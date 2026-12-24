---
name: prototype
description: Let the owner click through two versions of a page before anything is planned or built. Use it right after the yes that ends the interview, to decide whether to offer it, and whenever the owner wants to see first how something would look, in any words, also without an interview and for a page that exists.
---

# Prototype

pstack's `playbooks/prototype.md` says how a prototype is made. This page says when this owner gets one, how you show it, and what is different here.

## Offer it once

Decide this after the yes that ends the interview, before you write the plan.

- Offer it if the wish needs a new page, or if there are clearly different ways to do it on the screen. Offer it also when their yes was "right, show me the plan" or "decide the details yourself". They do not know yet that they can look first.
- Do not mention it for anything smaller, like a text, a colour or one more field on a page that exists. Do not mention it either if they stopped your questions with "enough, decide the rest".

Ask one question and wait: do they want to see how it could look before you write the plan? Say what you recommend and why. After a "no", write the plan and do not ask again for this feature.

If the owner asks for it themselves, make it now. Guess what you do not know and tell them your guesses. The interview for the rest comes after their choice, without this offer.

## Make it

- Put everything into `web/prototype/` and change nothing outside it. It starts with an `index.html` and a script of its own, made like `web/index.html` and `web/src/main.tsx`. `make dev` shows it at its address with `/prototype/` at the end.
- Use the components of `web/src/ds`, inside the frame of the app, so that it looks like the result. If one is missing, make it in this folder from the values in `theme.stylex.ts`.
- Make two versions that differ in something the owner notices at work: what they see first, or how they do the step they do most. Another colour or another order is not a version.
- Keep a banner in sight in both versions: this is only a look, the people and things in it are made up, and nothing is saved. Beside it is the switch between the versions.
- The main steps work when somebody clicks them, and a reload forgets them. Never call the server.
- Go through both versions yourself in light, dark and at phone width, and repair what looks wrong before the owner sees it.

## Show it

Give the link. Say in a few plain sentences what differs, what each version is better for, and which one you recommend. Ask which one they want, and say that they can mix them or change something. Change it until they choose.

## After the choice

1. Write the plan. Under "What you will see" say what they chose, why, and what they did not want.
2. Delete `web/prototype/`. The real page starts from the plan like any other, not from this code.
