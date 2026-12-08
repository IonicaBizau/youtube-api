"use strict";

const assert = require("assert")
    , http = require("http")
    , Youtube = require("../lib")
    ;

let lastRequest = null;
const server = http.createServer((req, res) => {
    lastRequest = req;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ items: [{ id: "abc" }] }));
});

const tests = [];
const it = (name, fn) => tests.push({ name, fn });

let rootUrl = null;

it("authenticates using an API key", async () => {
    const key = Youtube.authenticate({ type: "key", key: "my-key" });
    assert.strictEqual(key, "my-key");
    await Youtube.videos.list({ part: "id", id: "abc" }, { rootUrl });
    assert.ok(lastRequest.url.includes("key=my-key"), lastRequest.url);
});

it("infers the key type when only the key is passed", async () => {
    Youtube.authenticate({ key: "other-key" });
    await Youtube.search.list({ part: "id", q: "test" }, { rootUrl });
    assert.ok(lastRequest.url.includes("key=other-key"), lastRequest.url);
});

it("authenticates using an OAuth access token", async () => {
    const oauth = Youtube.authenticate({ type: "oauth", token: "my-token" });
    assert.strictEqual(oauth.credentials.access_token, "my-token");
    await Youtube.videos.list({ part: "id", id: "abc" }, { rootUrl });
    assert.strictEqual(lastRequest.headers.authorization, "Bearer my-token");
});

it("supports the access_token field", async () => {
    Youtube.authenticate({ type: "oauth", access_token: "other-token" });
    await Youtube.videos.list({ part: "id", id: "abc" }, { rootUrl });
    assert.strictEqual(lastRequest.headers.authorization, "Bearer other-token");
});

it("passes the expiry date to the OAuth2 client", () => {
    const expiry = Date.now() - 1000;
    const oauth = Youtube.authenticate({
        type: "oauth"
      , client_id: "id"
      , client_secret: "secret"
      , redirect_url: "http://localhost:5000/oauth2callback"
      , access_token: "token"
      , refresh_token: "refresh"
      , expiry_date: expiry
    });
    assert.deepStrictEqual(oauth.credentials, {
        access_token: "token"
      , refresh_token: "refresh"
      , expiry_date: expiry
    });
    // The token is expired, so it will be refreshed before the next request
    assert.strictEqual(oauth.isTokenExpiring(), true);
});

it("throws a helpful error when the access token is passed as key", () => {
    assert.throws(() => Youtube.authenticate({ type: "oauth", key: "token" }), /access_token/);
});

it("throws on unknown authentication types", () => {
    assert.throws(() => Youtube.authenticate({ type: "foo" }), /Unsupported authentication type/);
});

it("supports callbacks", done => {
    Youtube.authenticate({ type: "key", key: "my-key" });
    Youtube.videos.list({ part: "id", id: "abc" }, { rootUrl }, (err, res) => {
        assert.ifError(err);
        assert.strictEqual(res.data.items[0].id, "abc");
        done();
    });
});

it("supports promises", async () => {
    const res = await Youtube.videos.list({ part: "id", id: "abc" }, { rootUrl });
    assert.strictEqual(res.data.items[0].id, "abc");
});

it("removes the authentication", async () => {
    Youtube.authenticate();
    assert.strictEqual(Youtube.getConfig().auth, undefined);
    await Youtube.videos.list({ part: "id", id: "abc" }, { rootUrl });
    assert.ok(!lastRequest.url.includes("key="), lastRequest.url);
    assert.strictEqual(lastRequest.headers.authorization, undefined);
});

it("does not change the global googleapis options", () => {
    Youtube.authenticate({ type: "key", key: "my-key" });
    assert.strictEqual(require("googleapis").google._options.auth, undefined);
});

server.listen(0, "127.0.0.1", async () => {
    rootUrl = `http://127.0.0.1:${server.address().port}/`;
    let failed = 0;
    for (const t of tests) {
        try {
            if (t.fn.length) {
                await new Promise((resolve, reject) => {
                    try { t.fn(resolve); } catch (e) { reject(e); }
                });
            } else {
                await t.fn();
            }
            console.log(`✓ ${t.name}`);
        } catch (e) {
            failed++;
            console.error(`✗ ${t.name}\n  ${e.stack}`);
        }
    }
    server.close();
    process.exitCode = failed ? 1 : 0;
});
