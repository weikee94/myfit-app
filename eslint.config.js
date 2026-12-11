import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

// ── Design-token guard ──────────────────────────────────────────────────────────────────────────
// Visual values live in src/index.css + tailwind.config.js (see docs/design-system.md). Components may
// only use the token utilities, so a hard-coded colour / radius / type size / shadow / z-index fails lint.
const PALETTE = 'red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|black|white'
const COLOR_UTILS = 'bg|text|border|ring|from|to|via|stroke|fill|divide|outline|decoration|accent|caret|placeholder|shadow'
const DESIGN_PATTERNS = [
  [new RegExp(`(?<![\\w-])(?:${COLOR_UTILS})-(?:${PALETTE})(?:-\\d{2,3})?(?![\\w-])`),
    'Tailwind palette colour — use a token (bg-card, text-muted-foreground, text-run, bg-live …)'],
  [/(?:^|[\s,(:"'`])#[0-9a-fA-F]{3,8}(?![\w-])/,
    'hex colour — add a token to src/index.css and use its utility or hsl(var(--token))'],
  [/(?<![\w-])(?:rgba?|hsla?)\(\s*[\d.]/,
    'colour literal — use hsl(var(--token)) so light / dark follow the theme'],
  [/(?<![\w-])[a-z][a-z-]*-\[[^\]]*#[0-9a-fA-F]{3,8}[^\]]*\]/,
    'arbitrary colour value'],
  [/(?<![\w-])[a-z][a-z-]*-\[-?\d*\.?\d+(?:px|rem|em)\]/,
    'arbitrary px/rem size — use a spacing / size / radius token'],
  [/(?<![\w-])text-(?:lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|8xl|9xl)(?![\w-])/,
    'raw font size — use text-subheading / heading / title / metric / metric-lg / display-sm / display'],
  [/(?<![\w-])font-(?:thin|extralight|light|bold|extrabold|black)(?![\w-])/,
    'raw font weight — weight comes from the type token; use font-medium / font-semibold for emphasis'],
  [/(?<![\w-])rounded(?:-[trbl]{1,2})?-(?:xl|2xl|3xl)(?![\w-])/,
    'raw radius — use rounded-card / rounded-hero (or sm / md / lg / full)'],
  [/(?<![\w-])shadow-(?:sm|md|lg|xl|2xl|inner)(?![\w-])|(?<=\s)shadow(?![\w-])|(?<![\w-])shadow(?=\s)/,
    'raw shadow — use shadow-raised / shadow-float / shadow-overlay'],
  [/(?<![\w-])z-(?:\d+|\[[^\]]+\])(?![\w-])/,
    'raw z-index — use z-floating / topbar / nav / fullscreen / overlay'],
]

const designTokens = {
  rules: {
    'no-hardcoded-style': {
      meta: { type: 'problem', schema: [] },
      create(context) {
        const check = (node, text) => {
          for (const [re, message] of DESIGN_PATTERNS) {
            const hit = text.match(re)
            if (hit) context.report({ node, message: `${message}: "${hit[0].trim()}"` })
          }
        }
        return {
          Literal(node) { if (typeof node.value === 'string') check(node, node.value) },
          TemplateElement(node) { check(node, node.value.cooked ?? '') },
        }
      },
    },
  },
}

export default tseslint.config(
  { ignores: ['dist', 'supabase/bundles'] },   // bundles are generated
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  },
  {
    // Content (plans, exercises) is data, not styling.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/data/**'],
    plugins: { design: designTokens },
    rules: {
      'design/no-hardcoded-style': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='style'] Property[key.name=/^(color|background|backgroundColor|borderColor|fill|stroke)$/]",
          message: 'Inline colours are not allowed — use a token class (or hsl(var(--token)) for SVG props).',
        },
      ],
    },
  },
)
