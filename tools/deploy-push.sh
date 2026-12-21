#!/usr/bin/env bash
# Owner-operated, dedicated Firebase project only. Never deploys Hosting or rules.
set -euo pipefail
PROJECT="${1:-}"
[[ "$PROJECT" =~ ^notre-jardin-[a-z0-9-]+$ ]] || { echo "Use: bash tools/deploy-push.sh notre-jardin-<id>" >&2; exit 1; }
cd "$(dirname "$0")/.."
command -v gcloud >/dev/null
command -v npm >/dev/null
SA="jardin-push@$PROJECT.iam.gserviceaccount.com"
ROLE="jardinPushRuntime"
PERMS='cloudmessaging.messages.create,datastore.databases.get,datastore.entities.get,datastore.entities.list'
echo "Project: $PROJECT — account: $SA"
gcloud projects describe "$PROJECT" --format='value(projectId)'
echo "Creates a dedicated service account and custom read/send role, plus Eventarc receiver."
echo "Firestore IAM reads cover the project database (encrypted content); no write or admin permission."
echo "Deploys two functions in Belgium; usage may incur Blaze charges. No existing data is deleted."
read -r -p "Type DEPLOY to proceed: " answer
[[ "$answer" == DEPLOY ]] || exit 1
if ! gcloud iam service-accounts describe "$SA" --project="$PROJECT" >/dev/null 2>&1; then
  gcloud iam service-accounts create jardin-push --display-name='Notre Jardin push runtime' --project="$PROJECT"
fi
if ! gcloud iam roles describe "$ROLE" --project="$PROJECT" >/dev/null 2>&1; then
  gcloud iam roles create "$ROLE" --project="$PROJECT" --title='Notre Jardin push runtime' --description='Read encrypted Firestore routing records and send FCM' --permissions="$PERMS" --stage=GA
fi
# Do not silently use a pre-existing, broader custom role.
gcloud iam roles describe "$ROLE" --project="$PROJECT" --format=json | python3 -c 'import json,sys; p=json.load(sys.stdin); expected=set(sys.argv[1].split(",")); assert not p.get("deleted") and set(p.get("includedPermissions",[]))==expected, "Unexpected custom role; stop and inspect IAM."' "$PERMS"
gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$SA" --role="projects/$PROJECT/roles/$ROLE" --condition=None --quiet >/dev/null
gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$SA" --role=roles/eventarc.eventReceiver --condition=None --quiet >/dev/null
printf 'JARDIN_PUSH_RUNTIME=%s\n' "$SA" > "functions/.env.$PROJECT"
npm ci --prefix functions
node -e "require('./functions/index.cjs')"
# Explicit function-only deployment avoids pushing the public, fail-closed rules.
npx --yes firebase-tools@14.27.0 deploy --non-interactive --project "$PROJECT" --only functions:jardin-push
for FUNC in jardinEventPush jardinMoodPush; do
  gcloud functions describe "$FUNC" --gen2 --region=europe-west1 --project="$PROJECT" --format=json | python3 -c 'import json,sys; f=json.load(sys.stdin); assert f.get("state")=="ACTIVE" and f["serviceConfig"]["serviceAccountEmail"]==sys.argv[1] and f["eventTrigger"]["serviceAccountEmail"]==sys.argv[1], "Function/trigger identity or state unexpected"; print(f["name"],f["state"])' "$SA"
done
echo "PUSH FUNCTIONS ACTIVE. The public VAPID key can now be configured on GitHub."
