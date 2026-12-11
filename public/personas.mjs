export const teammateNames = { kai: 'AJ', mira: 'eONE', eva: 'eTWO' };
export const teammateIds = Object.keys(teammateNames);
export const maxPersonaLength = 12_000;

export function cleanPersona(value) {
  if (typeof value !== 'string' || value.length > maxPersonaLength || value.includes('\0')) return null;
  return value.trim() || null;
}

export const personaPrompt = `Help me make a reusable Bureau Three persona in Markdown that reflects how I work and make decisions.

Start with my CV, expertise notes, or an example of a problem I solved. If I have not supplied any of those, interview me. Ask one short question at a time. Ask about my field, a real problem I broke down, what evidence I used, trade-offs I made, and how I checked the outcome. Clarify important gaps before drafting.

Write a plain Markdown file named persona.md, under 12,000 characters, with these headings:
# Persona
## Expertise and scope
## How I break down a problem
## Decision rules and trade-offs
## Questions to ask when context is missing
## How I check my work
## How I communicate
## Worked example

Use concrete routines and decision rules I actually describe. Include a worked example based on my input. Mark uncertainties clearly and avoid inventing experience or qualifications. Omit contact details, identifiers, credentials, and confidential material. Return only the Markdown when the interview is complete.`;
