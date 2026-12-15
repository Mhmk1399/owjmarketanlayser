Add Divar authentication and listing-contact lookup to this project. This project starts without an authenticated Divar account. I want a user to start sign-in from the app, complete Divar’s phone-number and OTP flow, and then request the poster’s contact number for a selected listing. Remove any dependency on Telegram from this workflow.

Reference repository

The existing crawler is at /home/mhmk/Documents/git/owjcrawler. Read these files if that checkout is accessible. If it is unavailable, tell me which files you need me to attach.

```
owjcrawler/
├── scripts/start-all.js                    # Starts the existing bot and crawler
├── owj-token-bot/src/
│   ├── bot/handlers.js                     # Current Telegram phone and OTP interaction
│   ├── divar/apiLogin.js                   # Existing login initiation and completion
│   ├── divar/tokens.js                     # Existing account record and JSON storage
│   └── api/server.js                       # Assigns authenticated accounts to crawler workers
├── token/src/
│   ├── index.js                            # Imports login functions from owj-token-bot
│   ├── coordinator.js                      # Tracks pending login requests
│   ├── server.js                           # Alternative service used by the Android flow
│   └── store.js                            # Device records and encrypted account storage
├── native/app/src/main/java/ir/owj/otpcompanion/
│   └── MainActivity.kt                     # Existing Android OTP interaction
└── src/crawler/
    ├── tokenClient.js                      # Obtains and caches a worker’s assigned account
    ├── contact.js                          # Authenticated lookup and phone response parsing
    └── listing.js                          # Calls the lookup for a specific listing token
```

Implementation requirements

1. Inspect this destination project first. Identify its frontend, backend, session handling, and listing detail view. Use its existing conventions. Treat the crawler as a reference. The new app should run independently of that checkout, Telegram, Android, and the crawler’s shared account pool.

2. Check Divar’s current official developer documentation for user authorization and listing-contact access. Confirm which sign-in flow, permissions, and contact operation are available to this app. The crawler calls its credential sAccessToken. Treat the credential as opaque unless Divar documents a JWT format. A successful sign-in alone does not establish permission to retrieve a poster’s phone number.

3. Add a “Connect Divar” action. My preferred experience is a Divar-hosted sign-in iframe where the user enters their account phone number and OTP directly with Divar. Use an iframe only if Divar explicitly supports embedding that flow. Otherwise, open the official authorization page in a popup or redirect and return the user to the same listing afterward. Keep phone and OTP entry on Divar’s origin. Use the documented callback to establish the connection.

4. Bind the Divar connection to the user who initiated it. Keep credentials server-side and use the project’s existing session and secret-storage mechanisms. The frontend should receive connection status. Support cancellation, expired authorization, reconnect, and disconnect. Exclude OTPs, tokens, and returned phone numbers from logs.

5. Add a “Show poster’s phone number” action to the listing detail view. Send the selected listing identifier to the backend and use the signed-in user’s authorization for the documented contact operation. Keep the login account’s phone number distinct from the poster’s number. Show clear states for sign-in required, phone available, no number available, permission denied, and temporary failure.

6. If Divar requires app registration, callback configuration, or an access grant, implement the supported portions and identify exactly what I need to configure. If the official integration does not expose poster phone numbers for this use case, say so plainly and provide an “Open listing on Divar” action. Keep any unsupported lookup visibly unavailable.

7. Verify the flow with the project’s existing test tools, including callback cancellation, session expiry, a listing with no number, and isolation between two signed-in users. In your final summary, list the files created or changed, required configuration, and which behaviors were verified locally or against Divar.

the codes you want are in a directory i told you
