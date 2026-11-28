# Security

Algeria Open Standard serves to prove the origin and the integrity of data. A
defect in the specification or in the reference implementation affects everyone
who adopts it.

## Reporting a defect

Do not write it in a public discussion. Use the private vulnerability reporting
of the repository ("Security" tab). Say what you found, how to reproduce it,
and attach a file that shows it if you can.

A defect of the specification counts as much as a defect of the code: an
ambiguous rule that two implementations read differently is a flaw.

## What the standard guarantees, and what it does not

The list of threats and of what stops them is in [spec/seal.md](spec/seal.md),
section 9. These limits are known and stated:

- a file from which the last segment was removed stays valid;
- the seal of the last segment can be removed: the file then reads as not
  sealed at its end, and a file that bears no seal at all proves nothing;
- a forgery sealed with a stolen key and witnessed by the directory before the
  key is revoked is believed, unless the holder sets the date of the
  revocation before it; a receipt is worth what the clock of the directory is
  worth;
- a file is in clear.

## The test keys

The keys of `formats/*/examples/keys/` are published on purpose. They protect
nothing. Never use them to seal anything other than examples.
