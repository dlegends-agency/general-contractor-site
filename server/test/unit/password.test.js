import test from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword, needsRehash, PARAMS } from "../../auth/password.js";
import { newToken, hashToken, looksLikeToken } from "../../auth/tokens.js";

test("a hash verifies its own password and nothing else", async () => {
    const h = await hashPassword("correct horse battery");
    assert.match(h, /^scrypt\$\d+\$\d+\$\d+\$[\w-]+\$[\w-]+$/);
    assert.equal(await verifyPassword("correct horse battery", h), true);
    assert.equal(await verifyPassword("correct horse batterY", h), false);
    assert.equal(await verifyPassword("", h), false);
});

test("the same password hashes differently each time (salted)", async () => {
    const [a, b] = await Promise.all([hashPassword("same-password"), hashPassword("same-password")]);
    assert.notEqual(a, b);
});

test("malformed or missing stored hashes are false, never a throw", async () => {
    for (const bad of [null, undefined, "", "plain", "scrypt$1$2$3", "bcrypt$a$b$c$d$e", "scrypt$99999999$8$1$AA$AA"]) {
        assert.equal(await verifyPassword("whatever", bad), false, String(bad));
    }
});

test("weaker parameters are flagged for rehash; current ones are not", async () => {
    const weak = await hashPassword("pw-for-rehash", { N: 1024, r: 8, p: 1 });
    assert.equal(await verifyPassword("pw-for-rehash", weak), true, "old params still verify");
    assert.equal(needsRehash(weak), true);
    assert.equal(needsRehash(await hashPassword("pw-for-rehash", PARAMS)), false);
});

test("unicode passwords are normalised before hashing", async () => {
    const h = await hashPassword("café-password");
    assert.equal(await verifyPassword("café-password", h), true);
});

test("tokens: 43 url-safe chars, unique, HMAC depends on the secret", () => {
    const t = newToken();
    assert.equal(looksLikeToken(t), true);
    assert.notEqual(newToken(), t);
    assert.equal(looksLikeToken("short"), false);
    assert.equal(looksLikeToken(t + "!"), false);
    assert.equal(hashToken(t, "a".repeat(40)), hashToken(t, "a".repeat(40)));
    assert.notEqual(hashToken(t, "a".repeat(40)), hashToken(t, "b".repeat(40)));
    assert.throws(() => hashToken(t, ""));
});
