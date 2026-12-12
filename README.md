# Parking Check: put it online for everyone (free)

You need: a free Vercel account (vercel.com) and a free Google AI Studio key (aistudio.google.com/api-keys).
An adult from the gurdwara should own both accounts.

1. Upload this folder to GitHub and import it into Vercel (Add New, Project, Import, Deploy).
2. At aistudio.google.com/api-keys create a key. Keep it private.
3. In Vercel: project, Settings, Environment Variables. Add  GEMINI_API_KEY  with the key. Save.
4. Deployments, the three dots on the top one, Redeploy.
5. Open your .vercel.app link and test with a car photo.
6. Make a QR code of the link for your slide or poster.

Notes
- The free Gemini tier has daily limits. If many people use it at once it may say "try again".
- On the free tier Google may use submitted photos to improve its products. Tell users not to include faces or plates, or switch to a paid key later.
- The per-visitor limit (15 checks an hour) is in api/check.js.
