import { getPropertyName } from '@eslint-community/eslint-utils';
import type { TSESLint } from '@typescript-eslint/utils';
import type { Rule } from 'eslint';

import { cssPropertiesIdxMap } from './concentric-order.js';
import { griffelShorthandCSSPropertiesSet } from './griffel-shorthands.js';

export const messageId = 'css-concentric-order';

type NodeStack = {
  upper: NodeStack | null;
  prevName: string | null;
};

const isValidOrder = (prevName: string, currentName: string) => {
  const prevOrder = cssPropertiesIdxMap.get(prevName);
  const currentOrder = cssPropertiesIdxMap.get(currentName);
  if (prevOrder !== undefined && currentOrder !== undefined) {
    if (prevOrder > currentOrder) {
      return false;
    }
    return true;
  } else if (prevOrder !== undefined || prevOrder === undefined && currentOrder === undefined) {
    return true;
  }
  return false;
};

const ruleFn = (context: TSESLint.RuleContext<string, Array<string>>): TSESLint.RuleListener => {
  let stack: NodeStack | null = null;

  return {
    ObjectExpression() {
      stack = {
        upper: stack,
        prevName: null
      };
    },

    'ObjectExpression:exit'() {
      // c8 ignore next -- stack is always non-null inside ObjectExpression:exit (set on entry above)
      if (stack) {
        stack = stack.upper;
      }
    },

    // regular property
    Property(node) {
      if (stack == null) {
        return;
      }

      if (node.parent?.type === 'ObjectPattern') {
        return;
      }

      const { prevName } = stack;
      const thisName = getPropertyName(node as Parameters<typeof getPropertyName>[0]) ?? null;

      if (thisName !== null) {
        stack.prevName = thisName;
      }

      if (prevName === null || thisName === null) {
        return;
      }

      if (!isValidOrder(prevName, thisName)) {
        context.report({
          data: {
            currentKey: thisName,
            prevKey: prevName
          },
          loc: node.key.loc,
          messageId
        });
      }
    },

    // identifier from spread element
    // griffel shorthands: ...shorthands.margin(...), ...shorthands.padding(...)
    Identifier(node) {
      if (stack == null) {
        return;
      }

      if (
        // checks for SpreadElement -> CallExpression -> MemberExpression
        node.parent?.type !== 'MemberExpression' ||
        node.parent.parent?.type !== 'CallExpression' ||
        node.parent.parent.parent?.type !== 'SpreadElement' ||

        // checks that Identifier name is one of Griffel shorthand CSS properties
        !griffelShorthandCSSPropertiesSet.has(node.name)
      ) {
        return;
      }

      const { prevName } = stack;
      const thisName = node.name;

      // c8 ignore next -- Identifier.name is typed as string in the AST spec, never null
      if (thisName !== null) {
        stack.prevName = thisName;
      }

      if (prevName === null || thisName === null) {
        return;
      }

      if (!isValidOrder(prevName, thisName)) {
        context.report({
          data: {
            currentKey: thisName,
            prevKey: prevName
          },
          loc: node.loc,
          messageId
        });
      }
    }
  };
};

// Plain rule object (formerly ESLintUtils.RuleCreator), so the published package
// has no runtime dependency on @typescript-eslint/utils and its typescript peer.
const ruleModule = {
  create: ruleFn,
  defaultOptions: [],
  meta: {
    docs: {
      description: 'CSS-in-JS properties should follow concentric order.',
      url: 'css-concentric-order/PLACEHOLDER_README.md'
    },
    messages: {
      'css-concentric-order': 'Expected css object key \'{{currentKey}}\' to be before \'{{prevKey}}\'.'
    },
    type: 'layout',
    schema: []
  },
  name: 'css-concentric-order'
} satisfies TSESLint.RuleModule<typeof messageId, []> & { name: string };

// Exported with ESLint's own rule type (eslint is a peer) so the emitted .d.ts
// does not reference @typescript-eslint/utils either.
export const rule = ruleModule as unknown as Rule.RuleModule;
