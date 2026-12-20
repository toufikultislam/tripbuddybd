/* Admin + database settings. Fill these in (Firebase web config is public by design; security = Firestore rules + owner check). See README. */
window.TB_FIREBASE = {
  ownerEmail: "",   // your exact login email (the only account that gets the admin panel)
  config: { apiKey: "", authDomain: "", projectId: "", appId: "" }
};
