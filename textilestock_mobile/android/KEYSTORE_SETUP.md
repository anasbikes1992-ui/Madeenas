# Release signing setup

The shipped `MadeenaTex_v3.0.0` APK was signed with the **Android debug key**.
That key is public and identical on every machine, so anyone can modify the app
and re-sign it as you. It also cannot be used to publish on Google Play. This is
a one-time setup to fix that.

**You must do this yourself** — it involves choosing passwords, and the keystore
must never be committed or shared.

## 1. Generate the keystore

From this directory (`textilestock_mobile/android`):

```bash
keytool -genkey -v \
  -keystore madeena-release.jks \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias madeena
```

You'll be asked for a keystore password, a key password, and your details
(name, organisation, city, country). Use strong, distinct passwords.

## 2. Create `key.properties`

Create `textilestock_mobile/android/key.properties`:

```properties
storePassword=<the keystore password from step 1>
keyPassword=<the key password from step 1>
keyAlias=madeena
storeFile=madeena-release.jks
```

`key.properties`, `*.jks`, and `*.keystore` are already git-ignored — verify with
`git status` that none of them appear before committing.

## 3. Back up the keystore

**Losing this file is unrecoverable.** Google Play will not accept an update
signed with a different key, and you would have to publish a brand-new app
listing and ask every user to reinstall.

Store `madeena-release.jks` and its passwords somewhere durable and private —
a password manager, or an encrypted backup you control. Do not keep the only
copy on the build machine.

## 4. Build

```bash
flutter build apk --release --obfuscate --split-debug-info=build/symbols
```

`--obfuscate` renames Dart symbols; `--split-debug-info` writes the mapping to
`build/symbols`. **Keep the symbols directory for each release you ship** —
without it, crash reports from that build are unreadable.

Verify the APK is signed with your key, not the debug key:

```bash
keytool -printcert -jarfile build/app/outputs/flutter-apk/app-release.apk
```

The owner should be your details from step 1 — **not** `CN=Android Debug`.

## Note for existing users

The current installs are debug-signed. Android refuses to update an app when the
signing key changes, so users must **uninstall the old app once** before
installing the new one. Local data is not affected — everything lives on the
server.

## Later: Google Play

When you publish, enrol in Play App Signing. You upload with this key (your
"upload key"), and Google re-signs with a key they hold. If the upload key is
ever lost, Google can reset it — the app signing key itself stays safe.
