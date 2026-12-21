#!/usr/bin/env bash
set -euo pipefail
PROJECT="${1:-}"
[[ "$PROJECT" =~ ^notre-jardin-[a-z0-9-]+$ ]] || exit 1
cd "$(dirname "$0")/.."
SA="jardin-ai@$PROJECT.iam.gserviceaccount.com"; BUCKET="$PROJECT-ai-quota"; ROLE=jardinAiPredict
printf 'Project: %s\nCreates a separate AI identity with model prediction and create-only access to a dedicated quota bucket; no Firestore access. Six model attempts per Belgian day, costs may apply, user prompts sent to Google.\n' "$PROJECT"
gcloud projects describe "$PROJECT" --format='value(projectId)'
read -r -p 'Owner Gmail: ' OWNER; read -r -p 'Partner Gmail: ' PARTNER
OWNER="${OWNER,,}"; PARTNER="${PARTNER,,}"
[[ "$OWNER" =~ ^[a-z0-9._+\-]+@gmail\.com$ && "$PARTNER" =~ ^[a-z0-9._+\-]+@gmail\.com$ && "$OWNER" != "$PARTNER" ]] || exit 1
read -r -p 'Type DEPLOY to proceed: ' ANSWER; [[ "$ANSWER" == DEPLOY ]] || exit 1
gcloud services enable aiplatform.googleapis.com storage.googleapis.com --project="$PROJECT"
if ! gcloud iam service-accounts describe "$SA" --project="$PROJECT" >/dev/null 2>&1; then gcloud iam service-accounts create jardin-ai --display-name='Notre Jardin AI' --project="$PROJECT"; fi
if ! gcloud iam roles describe "$ROLE" --project="$PROJECT" >/dev/null 2>&1; then gcloud iam roles create "$ROLE" --project="$PROJECT" --title='Notre Jardin AI prediction' --permissions=aiplatform.endpoints.predict --stage=GA; fi
gcloud iam roles describe "$ROLE" --project="$PROJECT" --format=json | python3 -c 'import json,sys; p=json.load(sys.stdin); assert not p.get("deleted") and p.get("includedPermissions")==["aiplatform.endpoints.predict"]'
gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$SA" --role="projects/$PROJECT/roles/$ROLE" --condition=None --quiet >/dev/null
if ! gcloud storage buckets describe "gs://$BUCKET" --project="$PROJECT" >/dev/null 2>&1; then gcloud storage buckets create "gs://$BUCKET" --project="$PROJECT" --location=europe-west1 --uniform-bucket-level-access --public-access-prevention; fi
gcloud storage buckets add-iam-policy-binding "gs://$BUCKET" --member="serviceAccount:$SA" --role=roles/storage.objectCreator --project="$PROJECT" >/dev/null
umask 077
printf 'JARDIN_AI_RUNTIME=%s\nJARDIN_AI_OWNER=%s\nJARDIN_AI_PARTNER=%s\n' "$SA" "$OWNER" "$PARTNER" > "library-ai/.env.$PROJECT"
npm ci --prefix library-ai
node -e "require('./library-ai/index.cjs')"
npx --yes firebase-tools@14.27.0 deploy --non-interactive --project "$PROJECT" --only functions:jardin-ai
gcloud functions describe jardinGuideAI --gen2 --region=europe-west1 --project="$PROJECT" --format=json | python3 -c 'import json,sys; f=json.load(sys.stdin); assert f.get("state")=="ACTIVE" and f["serviceConfig"]["serviceAccountEmail"]==sys.argv[1]; print("AI GUIDE ACTIVE")' "$SA"
