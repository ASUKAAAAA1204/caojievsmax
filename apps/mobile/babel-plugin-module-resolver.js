const path = require('path');

function toPosixPath(filePath) {
  return filePath.split(path.sep).join('/');
}

function rewriteAlias(source, filename) {
  if (!source.startsWith('@/')) {
    return null;
  }

  const projectRoot = __dirname;
  const targetPath = path.resolve(projectRoot, 'src', source.slice(2));
  const relativePath = path.relative(path.dirname(filename), targetPath);
  const normalized = toPosixPath(relativePath);

  if (normalized.startsWith('.')) {
    return normalized;
  }

  return `./${normalized}`;
}

module.exports = function aliasPlugin() {
  return {
    name: 'wxwordtool-alias-at-src',
    visitor: {
      ImportDeclaration(path, state) {
        const replacement = rewriteAlias(path.node.source.value, state.file.opts.filename);
        if (replacement) {
          path.node.source.value = replacement;
        }
      },
      ExportAllDeclaration(path, state) {
        if (!path.node.source) {
          return;
        }

        const replacement = rewriteAlias(path.node.source.value, state.file.opts.filename);
        if (replacement) {
          path.node.source.value = replacement;
        }
      },
      ExportNamedDeclaration(path, state) {
        if (!path.node.source) {
          return;
        }

        const replacement = rewriteAlias(path.node.source.value, state.file.opts.filename);
        if (replacement) {
          path.node.source.value = replacement;
        }
      },
      CallExpression(path, state) {
        const callee = path.node.callee;

        if (
          callee.type !== 'Identifier' ||
          callee.name !== 'require' ||
          path.node.arguments.length !== 1 ||
          path.node.arguments[0].type !== 'StringLiteral'
        ) {
          return;
        }

        const replacement = rewriteAlias(path.node.arguments[0].value, state.file.opts.filename);
        if (replacement) {
          path.node.arguments[0].value = replacement;
        }
      },
    },
  };
};
