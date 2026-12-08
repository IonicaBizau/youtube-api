"use strict";

// Dependencies
const Google = require("googleapis").google;

// Options shared with the YouTube client. googleapis keeps a reference to this
// object, so setting `apiOptions.auth` updates the authentication of every
// request made through this module, without touching the global `googleapis`
// options (which other libraries in the same process may rely on).
// (googleapis removes the `version` field from this object.)
const apiOptions = { version: "v3" };
const youtube = Google.youtube(apiOptions);

// The YouTube client
const Client = module.exports = function () {};

// The OAuth2 credential fields we pass to the OAuth2 client
const CREDENTIAL_FIELDS = ["access_token", "refresh_token", "expiry_date", "token_type", "id_token", "scope"];

(function () {
    const config = {};

    /**
     * authenticate
     * Sets an authentication method to have access to protected resources.
     *
     * Supported types:
     *
     *  - `oauth`: OAuth2 authentication. Accepts the `client_id`,
     *    `client_secret`, `redirect_url` (or `redirect_uri`) fields and,
     *    optionally, the stored tokens: `access_token` (or `token`),
     *    `refresh_token` and `expiry_date`. Returns the OAuth2 client
     *    (use it to generate the auth url, get the tokens etc).
     *  - `key`: API key authentication, for requests which do not need user
     *    authorization. Accepts the `key` field. Returns the key.
     *
     * If the `type` is not provided, it is `key` when only the `key` field is
     * set, and `oauth` otherwise. Calling `authenticate()` without arguments
     * removes the authentication.
     *
     * @name authenticate
     * @function
     * @param {Object} options An object containing the authentication information.
     * @return {Object|String} The authentication object (the OAuth2 client or the API key).
     */
    this.authenticate = function (options) {
        if (!options) {
            config.auth = undefined;
            apiOptions.auth = undefined;
            return;
        }

        if (typeof options !== "object") {
            throw new TypeError("The authentication options should be an object.");
        }

        const type = options.type || (options.key && !hasOAuthFields(options) ? "key" : "oauth");

        let authObj = null;
        switch (type) {
            case "oauth":
                authObj = createOAuthClient(options);
                break;
            case "key":
                if (!options.key || typeof options.key !== "string") {
                    throw new Error("The `key` field (your API key) is required when using the `key` authentication type.");
                }
                authObj = options.key;
                break;
            default:
                throw new Error(`Unsupported authentication type: ${type}. Use "oauth" or "key".`);
        }

        apiOptions.auth = authObj;
        config.auth = options;

        return authObj;
    };

    /**
     * getConfig
     * Returns Client configuration object
     *
     * @name getConfig
     * @function
     * @return {Object} Client configuration object
     */
    this.getConfig = function () {
        return config;
    };

    // Add Google YouTube API functions (activities, videos, search etc)
    for (const f in youtube) {
        this[f] = youtube[f];
    }
}).call(Client);

/*!
 * hasOAuthFields
 * Checks if the options contain OAuth2 specific fields.
 */
function hasOAuthFields (options) {
    return ["client_id", "client_secret", "redirect_url", "redirect_uri", "token"]
        .concat(CREDENTIAL_FIELDS)
        .some(c => options[c] !== undefined);
}

/*!
 * createOAuthClient
 * Creates the OAuth2 client and sets the stored credentials, if any.
 */
function createOAuthClient (options) {
    const accessToken = options.access_token || options.token;

    // A common mistake is passing the access token in the `key` field
    if (!accessToken && !options.refresh_token && !options.client_id && options.key) {
        throw new Error("The `key` field is used for API keys (with `type: \"key\"`). To authenticate using an OAuth2 access token, pass it in the `access_token` (or `token`) field.");
    }

    const authObj = new Google.auth.OAuth2(
        options.client_id
      , options.client_secret
      , options.redirect_url || options.redirect_uri
    );

    const credentials = {};
    CREDENTIAL_FIELDS.forEach(c => {
        if (options[c] !== undefined && options[c] !== null) {
            credentials[c] = options[c];
        }
    });
    if (accessToken) {
        credentials.access_token = accessToken;
    }

    // Accept dates and date strings too
    if (credentials.expiry_date !== undefined) {
        credentials.expiry_date = new Date(credentials.expiry_date).getTime();
    }

    authObj.setCredentials(credentials);
    return authObj;
}
