import { getDeployStore, getStore } from "@netlify/blobs";

// Production files go to site-wide stores; previews and branch deploys use
// deploy-scoped stores so test files never mix with real customer files.
function store(name, context) {
  return context?.deploy?.context === "production" ? getStore(name) : getDeployStore(name);
}

export const uploadStore = (context) => store("ad-brief-uploads", context);
export const videoStore = (context) => store("ad-videos", context);
