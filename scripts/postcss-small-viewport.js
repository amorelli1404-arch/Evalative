/**
 * scripts/postcss-small-viewport.js
 *
 * Safari before 15.4 doesn't know svh, dvh and lvh: a height written with one
 * of them is dropped, and the cover or the photo row falls to nothing. This
 * writes the same value in vh wherever the stylesheets use them:
 *   height: 100svh        gets   height: 100vh   in front of it
 *   --screen: 100svh      gets   its vh twin in @supports not (height: 1svh),
 *                         because a custom property takes any text and only
 *                         fails where it is used
 * Newer browsers read what is written in the stylesheet, unchanged.
 */
const UNIT = /(\d*\.?\d+)[sdl]vh\b/g;
const NEW = /\d[sdl]vh\b/;

module.exports = () => ({
  postcssPlugin: "small-viewport-fallback",
  OnceExit(root, { AtRule }) {
    root.walkRules((rule) => {
      const props = [];
      rule.each((node) => {
        if (node.type !== "decl" || !NEW.test(node.value)) return;
        const value = node.value.replace(UNIT, "$1vh");
        if (node.prop.startsWith("--")) props.push(node.clone({ value }));
        else if (node.prev()?.prop !== node.prop) node.cloneBefore({ value });
      });
      if (!props.length || rule.parent?.name === "supports") return;
      const twin = rule.clone({ nodes: [] });
      twin.append(props);
      const old = new AtRule({ name: "supports", params: "not (height: 1svh)" });
      old.append(twin);
      rule.after(old);
    });
  },
});
module.exports.postcss = true;
