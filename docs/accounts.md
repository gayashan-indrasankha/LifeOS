# Accounts and sign-in

LifeOS uses [Better Auth](https://better-auth.com) for passwords, sessions and codes. This page covers what LifeOS adds and why. The rules live in [`lib/auth/server.ts`](../lib/auth/server.ts), and [`tests/unit/auth-flows.test.ts`](../tests/unit/auth-flows.test.ts) runs them against a real database.

## Creating an account

1. The person enters a name, an email address and a password.
2. The server creates an account that cannot be used yet and emails a six-digit code.
3. The code **and** the password together activate the account. Then the password signs in.

The code alone is not enough for a reason. Anyone can register somebody else's address with a password they chose. If the owner of the inbox later confirmed the address with only a code, they would activate the stranger's password. When the passwords differ, the owner is asked to reset the password instead, which replaces the stranger's.

## What protects a code

| Risk                                  | Protection                                                                                     |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Guessing                              | Five tries for each code, ten minutes of life, and a limit on how many codes can be sent       |
| Reading the database                  | Only an HMAC made with the server secret is stored                                             |
| Finding out who has an account        | Sign-up and reset give the same answer for every address, and the email leaves after the reply |
| Using a reset to skip the second step | A reset never signs anyone in, so two-step sign-in still asks for its code                     |

## Limits

Better Auth counts requests for each IP address. LifeOS also counts for each account, so spreading guesses over many addresses does not help. Both counters are in PostgreSQL, because serverless instances do not share memory.

| Action                  | Limit for one account |
| ----------------------- | --------------------- |
| Log in                  | 10 in 15 minutes      |
| Send a code             | 6 in an hour          |
| Verify an email address | 20 in an hour         |
| Enter a two-step code   | 10 for each sign-in   |
| Delete the account      | 5 in 15 minutes       |

The cost of the first limit is that somebody could lock an account for 15 minutes by guessing on purpose. The password reset still works during that time.

## Settings

- **Email:** needs the current password and a code from the new inbox. The old address gets a notice.
- **Password:** needs the current password, signs out every other device and sends a notice.
- **Two-step sign-in:** optional, with an emailed code after the password. A device can be remembered for 30 days.
- **Devices:** lists every sign-in and can end each one. The list never includes session tokens.
- **Delete account:** needs the password and removes everything in one transaction.

## The offline apps

The Windows and Android builds run the same server against a database on the device. They cannot send email and have no remote attacker to verify against, so codes, reset and two-step sign-in are off there. `emailEnabled` in `lib/auth/server.ts` is the only switch.
