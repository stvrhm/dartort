import { definePlugin, defineRule } from '@oxlint/plugins'
import type { Context, ESTree } from '@oxlint/plugins'

const pascalCasePattern = /^[A-Z][A-Za-z0-9]*$/u

const interfacePascalCaseRule = defineRule({
  create(context: Context) {
    return {
      TSInterfaceDeclaration(node: ESTree.TSInterfaceDeclaration) {
        if (pascalCasePattern.test(node.id.name)) {
          return
        }

        context.report({
          message: 'Interface names must use PascalCase.',
          node: node.id,
        })
      },
    }
  },
  meta: {
    type: 'suggestion',
  },
})

/**
 * Enforces the repo convention that TypeScript interface names use PascalCase.
 * This is intentionally limited to interface declarations so it does not affect
 * other identifiers that may have different naming constraints in other rules.
 */
export default definePlugin({
  meta: {
    name: 'remix-interface',
  },
  rules: {
    'interface-pascal-case': interfacePascalCaseRule,
  },
})
