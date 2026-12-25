import { definePlugin, defineRule } from '@oxlint/plugins'
import type { Context, ESTree } from '@oxlint/plugins'

const noTypescriptAccessibilityRule = defineRule({
  create(context: Context) {
    return {
      MethodDefinition(node: ESTree.MethodDefinition) {
        if (node.accessibility === null || node.accessibility === undefined) {
          return
        }

        if (node.kind !== 'constructor') {
          context.report({
            message:
              "Use native methods: omit 'public'; for private behavior use '#private' fields/methods.",
            node,
          })
          return
        }

        if (node.accessibility === 'public') {
          context.report({
            message: "Omit 'public' on constructors; it's the default.",
            node,
          })
        }
      },
      PropertyDefinition(node: ESTree.PropertyDefinition) {
        if (node.accessibility === null || node.accessibility === undefined) {
          return
        }

        context.report({
          message: "Use native class fields: omit 'public' and use '#private' for private state.",
          node,
        })
      },
      TSParameterProperty(node: ESTree.TSParameterProperty) {
        if (node.accessibility === null || node.accessibility === undefined) {
          return
        }

        context.report({
          message:
            "Avoid TS parameter properties; declare fields explicitly and use '#private' when needed.",
          node,
        })
      },
    }
  },
  meta: {
    type: 'problem',
  },
})

/**
 * Enforces the repo's class style rules by rejecting TypeScript accessibility
 * modifiers and parameter properties. In this codebase we rely on native class
 * fields, implicit public members, and `#private` state instead of TS-only syntax.
 */
export default definePlugin({
  meta: {
    name: 'remix-typescript',
  },
  rules: {
    'no-typescript-accessibility': noTypescriptAccessibilityRule,
  },
})
