# Parking Check: put it online for everyone

You need: a free Vercel account (vercel.com) and an Anthropic API key (console.anthropic.com).
An adult from the gurdwara committee should own both accounts.

1. At console.anthropic.com create an API key. In Billing, set a small monthly spend limit (for example $20).
2. Install Node.js, then in this folder run:  npx vercel
   (log in, accept the defaults)
3. In the Vercel dashboard open the project, then Settings, Environment Variables.
   Add  ANTHROPIC_API_KEY  with your key. Redeploy with:  npx vercel --prod
4. Open the link Vercel gives you. That is the app. Test it with a photo.
5. Put that link on your slide and make a QR code for it.
6. On a phone, "Add to Home Screen" makes it behave like an app.

Optional: in Vercel, Settings, Domains, add something like parking.yourgurdwara.org.

Notes
- Each check costs a small amount on your Anthropic account. The spend limit protects you.
- The per-visitor limit (15 checks an hour) is in api/check.js.
- Photos are sent for analysis and are not stored by this app.
