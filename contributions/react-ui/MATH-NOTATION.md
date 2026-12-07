# Shared mathematical notation — StudyLC and StudyJC

The user wants mathematical writing and formula entry to be a first-class capability across subjects and tools, in the same visual style as ChatGPT. This extends UI-49 and the master specification's mathematical input requirements, rather than adding a new competing Maths Helper or flashcard system.

## Architecture and format
- Store the original LaTeX string using the existing field and version contract. A new typed content block may use an explicit math kind with a LaTeX source string and inline/display flag. Preserve original stored values, IDs, surrounding text, delimiters, and existing drafts. Do not automatically rewrite existing records. No schema migration is required for this contribution.
- Use KaTeX for display, including accessible MathML output. The shared MathExpression uses the renderer's DOM API, no raw HTML injection, trust disabled, fresh macros, bounded expansion and size, and explicit source fallback. This is defense in depth, not a proof of safety.
- Use MathLive for visual editing, retaining a plain LaTeX source mode. Its import is deferred until the visual editor is required. The preview includes 39 grouped keyboard templates for arithmetic, roots, trigonometry, calculus, probability, vectors, matrices and units. Do not require students to learn TeX syntax.
- MathText recognises explicit inline and display math delimiters (\(...\), \[...\], and double dollars), preserves code spans and surrounding text, and does not reinterpret ordinary currency. For old single-dollar content, use the existing legacy parsing contract or a deliberate migration adapter, not a global regex. Typed math blocks are preferable for newly generated content.
- LaTeX is a typesetting language, not a numerical or symbolic execution language. A separate bounded parser or existing mathematical engine must handle calculations, graphing and equivalence assessment. Never use eval or arbitrary executable code. Correctness is not string equality: x+x and 2x may be equivalent under the applicable domain. Rendering success is not proof of mathematical correctness.

## Integration priorities
1. Inspect the actual React application and existing Maths Helper/flashcard keypad and rendering logic. Reuse existing KaTeX, MathJax, MathLive or other compatible installed implementations as appropriate. Do not introduce two competing formula editors. The contribution's imports assume KaTeX and MathLive are available; no dependencies or lockfile were modified.
2. Adopt one shared display adapter in Sparky, worked solutions, exam papers and marking schemes, flashcard fronts/backs, notes, formula sheets, course specifications, and scientific explanations. Use explicit typed math blocks and the existing sanitised Markdown renderer for mixed content. Keep accessible text equivalents and copying functionality.
3. Adopt one controlled math input in Maths Helper, card editing, Smart Test maths responses, exam practice, graph plotter and equation-based tools. Persist raw source with existing autosave, account writer and conflict handling. Never overwrite an existing formula merely because a visual editor canonicalises its LaTeX. Test empty and incomplete input, pasted expressions, caret insertion, undo, focus and mobile keyboard behavior.
4. Build a vetted formula/equation library tagged by course, subject and topic using verified source material and existing course-spec ownership. The five demo examples are original generic examples, not a comprehensive or official SEC formula booklet.
5. For numerical and symbolic assessment, use the existing validated math engine and question schema. Support units, answer tolerances, domain restrictions, multiple equivalent expressions, exact vs approximate values and step-by-step reasoning where applicable. Do not silently classify a correct answer as wrong because its formatting differs. Keep ambiguous answers reviewable. AI marking is not necessary for deterministic cases.
6. In AI-generated content, require validated math blocks and allowlisted model parameters. Reject unsupported commands and preserve raw text if notation cannot be rendered. Do not accept arbitrary HTML, code, URLs, privileged actions or dynamic macros from model output.

## Verification and release gates
The source-handling algorithms and keyboard definitions passed 158 JavaScript assertions; the TypeScript checks are included. Neither the final TS/TSX nor the KaTeX/MathLive packages have been compiled or run in a browser here. Before integrating, inspect current package versions and security advisories, pin compatible patched versions in the existing lockfile, bundle fonts/styles locally, and confirm CSP and offline PWA asset behavior. Avoid CDN runtime dependencies. The preliminary command denylist is not a full parser or sanitizer. In particular, exercise malicious and malformed input in the actual renderer and editor (including paste, custom macros, commands, deep nesting and long input); do not ship the editor as an untrusted-input boundary without review.

Test fractions, roots, powers, nested integrals, matrices, vectors, inequalities, Greek letters, scientific notation, chemistry subscripts, units, Unicode, incomplete expressions, long matrices and copy/paste. Check screen-reader output, contrast and focus, keyboard and touch, 390px/768px/1200px widths, dark mode and simultaneous instances. Check actual package asset loading and error fallback. Verify no real flashcard data, review history or exam answers change during a preview. The current component 49 preview is not a production route. Update the master requirements matrix only after actual verification.

References (public library documentation):
- https://katex.org/docs/api
- https://katex.org/docs/options.html
- https://katex.org/docs/security
- https://mathlive.io/mathlive/guides/react/
- https://mathlive.io/mathfield/guides/commands/
- https://mathlive.io/mathfield/guides/interacting/
