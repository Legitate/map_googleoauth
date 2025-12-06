// src/google-auth.js
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { createTokenForUser } from "./oauth.js"; // we'll add this to oauth.js

// Use environment variables in dev:
// GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SERVER_ROOT_URL (e.g. http://127.0.0.1:8080)
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "1029041804064-h7ppp9ckpfjv3bl1ba2ddi17kpec32lb.apps.googleusercontent.com";
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || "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";
const SERVER_ROOT = process.env.SERVER_ROOT || "http://127.0.0.1:8080";

passport.serializeUser(function(user, done) {
  done(null, user);
});
passport.deserializeUser(function(obj, done) {
  done(null, obj);
});

passport.use(new GoogleStrategy({
  clientID: GOOGLE_CLIENT_ID,
  clientSecret: GOOGLE_CLIENT_SECRET,
  callbackURL: `${SERVER_ROOT}/auth/google/callback`
}, async function(accessToken, refreshToken, profile, done) {
  // profile contains user's Google info (id, emails, displayName)
  // We will create an internal token and attach it to the profile object.
  try {
    const email = (profile.emails && profile.emails[0] && profile.emails[0].value) || null;
    // createTokenForUser will generate and persist an MCP token (see oauth.js changes)
    const internalToken = await createTokenForUser(email || profile.id);
    // attach token to user object
    profile.internalToken = internalToken;
    return done(null, profile);
  } catch (err) {
    return done(err, null);
  }
}));

export default passport;