"use strict";

/**
 * This script uploads a video (by default `video.mp4` from the current
 * directory, or the path passed as the first argument) to YouTube.
 *
 * Setup:
 *
 *  1. In the Google Cloud Console, enable the "YouTube Data API v3" and
 *     create OAuth client credentials (type "Web application").
 *  2. Add `http://localhost:5000/oauth2callback` to the "Authorized redirect
 *     URIs" of the credentials.
 *  3. Download the credentials as JSON and save them as `credentials.json`
 *     next to this script.
 *  4. Install the dependencies:
 *
 *     npm i youtube-api r-json lien opn bug-killer pretty-bytes
 *
 *  5. Run `node index.js path/to/video.mp4`. A browser window will open where
 *     you sign in and allow access. Google then redirects you to
 *     `http://localhost:5000/oauth2callback`, where this script gets the tokens
 *     and starts the upload. Don't open the callback url manually.
 * */

const Youtube = require("../lib")
    , fs = require("fs")
    , readJson = require("r-json")
    , Lien = require("lien")
    , Logger = require("bug-killer")
    , opn = require("opn")
    , prettyBytes = require("pretty-bytes")
    ;

// I downloaded the file from OAuth2 -> Download JSON
const CREDENTIALS = readJson(`${__dirname}/credentials.json`)
    , { client_id, client_secret } = CREDENTIALS.web || CREDENTIALS.installed
    , REDIRECT_URL = "http://localhost:5000/oauth2callback"
    , VIDEO_PATH = process.argv[2] || "video.mp4"
    ;

// Init lien server
let server = new Lien({
    host: "localhost"
  , port: 5000
});

// Authenticate
// You can access the Youtube resources via OAuth2 only.
// https://developers.google.com/youtube/v3/guides/moving_to_oauth#service_accounts
let oauth = Youtube.authenticate({
    type: "oauth"
  , client_id
  , client_secret
  , redirect_url: REDIRECT_URL
});

// Open the consent screen. You can open this url anywhere you want
// (e.g. in an Electron BrowserWindow).
const authUrl = oauth.generateAuthUrl({
    access_type: "offline"
  , scope: ["https://www.googleapis.com/auth/youtube.upload"]
});
Logger.log(`Open the following url in your browser if it doesn't open automatically: ${authUrl}`);
opn(authUrl);

// Handle oauth2 callback
server.addPage("/oauth2callback", async lien => {
    if (!lien.query.code) {
        return lien.end("Missing the code parameter. Open the authorization url printed in the terminal first.", 400);
    }

    Logger.log("Trying to get the token using the following code: " + lien.query.code);

    try {
        const { tokens } = await oauth.getToken(lien.query.code);
        Logger.log("Got the tokens.");

        // Save the tokens (e.g. in a database) and reuse them later by
        // passing them to `Youtube.authenticate`.
        oauth.setCredentials(tokens);

        lien.end("The video is being uploaded. Check out the logs in the terminal.");

        const fileSize = fs.statSync(VIDEO_PATH).size;
        const res = await Youtube.videos.insert({
            requestBody: {
                // Video title and description
                snippet: {
                    title: "Testing YoutTube API NodeJS module"
                  , description: "Test video upload via YouTube API"
                }
                // I don't want to spam my subscribers
              , status: {
                    privacyStatus: "private"
                }
            }
            // This is for the callback function
          , part: "snippet,status"

            // Create the readable stream to upload the video
          , media: {
                body: fs.createReadStream(VIDEO_PATH)
            }
        }, {
            // Show the upload progress
            onUploadProgress: evt => {
                const progress = (evt.bytesRead / fileSize) * 100;
                Logger.log(`${prettyBytes(evt.bytesRead)} uploaded (${Math.round(progress)}%).`);
            }
        });

        Logger.log(`Done. The video id is ${res.data.id}.`);
    } catch (err) {
        Logger.log(err, "error");
    }

    process.exit();
});
