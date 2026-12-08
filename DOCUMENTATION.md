## Documentation

You can see below the API reference of this module.

### `authenticate(options)` <sup><small><kbd>function</kbd></small></sup>

Sets an authentication method to have access to protected resources.

Supported types:

 - `oauth`: OAuth2 authentication. Accepts the `client_id`,
   `client_secret`, `redirect_url` (or `redirect_uri`) fields and,
   optionally, the stored tokens: `access_token` (or `token`),
   `refresh_token` and `expiry_date`. Returns the OAuth2 client
   (use it to generate the auth url, get the tokens etc).
 - `key`: API key authentication, for requests which do not need user
   authorization. Accepts the `key` field. Returns the key.

If the `type` is not provided, it is `key` when only the `key` field is
set, and `oauth` otherwise. Calling `authenticate()` without arguments
removes the authentication.

#### Params
- **Object** `options`: An object containing the authentication information.

#### Return
- **Object|String** The authentication object (the OAuth2 client or the API key).

### `getConfig()` <sup><small><kbd>function</kbd></small></sup>

Returns Client configuration object

#### Return
- **Object** Client configuration object

