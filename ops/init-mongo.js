// Runs on mongo's loopback interface under the localhost exception on first start.
const admin = db.getSiblingDB("admin");
const env = process.env;
const root = { user: "ops", pwd: env.MONGO_ROOT_PASSWORD };
function authenticate() {
  try { return !!admin.auth({ ...root }).ok; } catch { return false; }
}
const provisioned = authenticate();
if (!admin.hello().setName) {
  const result = admin.runCommand({ replSetInitiate: { _id: "campus", members: [{ _id: 0, host: "mongo:27017" }] } });
  if (!result.ok && result.codeName !== "AlreadyInitialized") throw Error("Replica initialization failed");
}
for (let n = 0; !admin.hello().isWritablePrimary && n < 90; n++) sleep(1000);
if (!admin.hello().isWritablePrimary) throw Error("Primary election timed out");
if (!provisioned) {
  admin.createUser({ ...root, roles: ["root"] });
  if (!authenticate()) throw Error("Operator authentication failed");
}
const app = db.getSiblingDB("campusmart");
if (!app.getUser("market")) app.createUser({
  user: "market", pwd: env.MONGO_APP_PASSWORD, roles: [{ role: "readWrite", db: "campusmart" }]
});
