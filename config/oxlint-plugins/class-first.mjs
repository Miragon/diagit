// Oxlint JS plugin: top-level functions belong in a class, or in a utils/ module when they are
// pure helpers. Oxlint has no `no-restricted-syntax`, so the rule lives here.
const MESSAGE =
  'Top-level functions belong in a class, or in a utils/ module when they are pure helpers.'

const isFunctionValue = (node) =>
  node?.type === 'ArrowFunctionExpression' || node?.type === 'FunctionExpression'

const topLevelFunctionsIn = (statement) => {
  const declaration =
    statement.type === 'ExportNamedDeclaration' || statement.type === 'ExportDefaultDeclaration'
      ? statement.declaration
      : statement
  if (!declaration) {
    return []
  }
  if (declaration.type === 'FunctionDeclaration') {
    return [declaration]
  }
  if (declaration.type === 'VariableDeclaration') {
    return declaration.declarations.filter((declarator) => isFunctionValue(declarator.init))
  }
  return []
}

export default {
  meta: { name: 'class-first' },
  rules: {
    'no-top-level-functions': {
      create(context) {
        return {
          Program(program) {
            for (const statement of program.body) {
              for (const node of topLevelFunctionsIn(statement)) {
                context.report({ node, message: MESSAGE })
              }
            }
          },
        }
      },
    },
  },
}
