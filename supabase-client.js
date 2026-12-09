
const SG_SUPABASE = window.supabase.createClient(
  window.SG_CONFIG.url,
  window.SG_CONFIG.key
);
console.log("Earn With SG connected!");


SG_SUPABASE.auth.getSession()
  .then(({ data, error }) => {
    if (error) {
      console.error("Supabase connection test failed:", error.message);
    } else {
      console.log("SUPABASE_AUTH_TEST_SUCCESS");
    }
  })
  .catch(error => console.error("Supabase test error:", error));
