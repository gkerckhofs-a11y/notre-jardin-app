#!/usr/bin/env bash
# One-time, keyless deployment access for the Notre Jardin public source repository.
# Run from an authenticated Google Cloud Shell as the owner of the dedicated project.
# Usage: bash tools/connect-firebase-github.sh PROJECT_ID
set -euo pipefail

P="${1:?Usage: bash tools/connect-firebase-github.sh PROJECT_ID}"
[[ "$P" =~ ^[a-z][a-z0-9-]{4,28}[a-z0-9]$ ]] || { echo "Invalid project ID"; exit 1; }
RID=1505368937
OID=331737602
POOL=jardin-github
PROVIDER=github
SA="jardin-deploy@${P}.iam.gserviceaccount.com"
NUM="$(gcloud projects describe "$P" --format='value(projectNumber)')"
[[ "$NUM" =~ ^[0-9]+$ ]] || exit 1

echo "Project: $P ($NUM)"
echo "GitHub: gkerckhofs-a11y/notre-jardin-app"
echo "Roles: Firebase Hosting Admin, Firebase Rules Admin, Service Usage Consumer."
echo "No service account key will be created."
read -r -p "Type CONNECT to continue: " confirmation
[[ "$confirmation" == CONNECT ]] || exit 1

gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com firebasehosting.googleapis.com firebaserules.googleapis.com --project="$P"

gcloud iam service-accounts create jardin-deploy --project="$P" --display-name="Notre Jardin GitHub deploy"
for role in roles/firebasehosting.admin roles/firebaserules.admin roles/serviceusage.serviceUsageConsumer; do
  gcloud projects add-iam-policy-binding "$P" --member="serviceAccount:$SA" --role="$role" --condition=None --quiet
done

gcloud iam workload-identity-pools create "$POOL" --project="$P" --location=global --display-name="Notre Jardin GitHub"

gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" \
  --project="$P" --location=global --workload-identity-pool="$POOL" \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id" \
  --attribute-condition="assertion.repository_id=='$RID' && assertion.repository_owner_id=='$OID' && assertion.ref=='refs/heads/main' && assertion.event_name=='workflow_dispatch' && assertion.workflow_ref=='gkerckhofs-a11y/notre-jardin-app/.github/workflows/deploy.yml@refs/heads/main'"

gcloud iam service-accounts add-iam-policy-binding "$SA" --project="$P" --role="roles/iam.workloadIdentityUser" \
  --member="principalSet://iam.googleapis.com/projects/$NUM/locations/global/workloadIdentityPools/$POOL/attribute.repository_id/$RID" \
  --condition=None --quiet

printf '\nFIREBASE_WIF_PROVIDER=projects/%s/locations/global/workloadIdentityPools/%s/providers/%s\n' "$NUM" "$POOL" "$PROVIDER"
printf 'FIREBASE_DEPLOY_SERVICE_ACCOUNT=%s\n' "$SA"
