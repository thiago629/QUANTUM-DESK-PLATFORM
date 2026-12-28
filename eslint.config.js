import hooks from 'eslint-plugin-react-hooks'
import ts from 'typescript-eslint'
export default ts.config(
  { ignores: ['**/dist*/**', '**/dist-ssr/**', '**/node_modules/**', '**/.vercel/**', '**/test-results/**', '**/playwright-report/**'] },
  ...ts.configs.recommended,
  { files: ['**/*.{ts,tsx}'], plugins: { 'react-hooks': hooks }, rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'warn', '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }], '@typescript-eslint/no-non-null-assertion': 'off', '@typescript-eslint/no-unused-expressions': ['error', { allowShortCircuit: true, allowTernary: true }] } },
)
