const { XMLParser } = require('fast-xml-parser');

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '' });

function parseBounds(str) {
  // Android: "[x1,y1][x2,y2]"
  const m = /\[(\d+),(\d+)\]\[(\d+),(\d+)\]/.exec(str || '');
  if (!m) return null;
  const x1 = +m[1], y1 = +m[2], x2 = +m[3], y2 = +m[4];
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx: Math.round((x1 + x2) / 2), cy: Math.round((y1 + y2) / 2) };
}

function flatten(node, out = []) {
  if (!node) return out;
  if (Array.isArray(node)) node.forEach(n => flatten(n, out));
  else {
    out.push(node);
    Object.keys(node).forEach(k => {
      if (k !== 'node' && typeof node[k] === 'object') flatten(node[k], out);
    });
    if (node.node) flatten(node.node, out);
  }
  return out;
}

function extractClickableAndroid(xml) {
  const json = parser.parse(xml);
  const nodes = flatten(json.hierarchy);
  return nodes
    .filter(n => n.class || n.resource_id || n['@_class'] || n['@_resource-id'] || n['@_bounds'])
    .map(n => ({
      className: n['@_class'],
      text: n['@_text'] || '',
      contentDesc: n['@_content-desc'] || '',
      resId: n['@_resource-id'] || '',
      clickable: (n['@_clickable'] || '') === 'true',
      enabled: (n['@_enabled'] || '') !== 'false',
      bounds: n['@_bounds'] || '',
      displayed: (n['@_displayed'] || '') !== 'false'
    }))
    .filter(e => e.enabled && e.displayed)
    .filter(e =>
      e.clickable ||
      (e.className && /Button|ImageButton|CheckBox|Switch|TextView/i.test(e.className)) ||
      Boolean(e.contentDesc)
    )
    .map(e => ({ ...e, rect: parseBounds(e.bounds) }))
    .filter(e => e.rect);
}

function extractClickableIOS(xml) {
  const json = parser.parse(xml);
  const nodes = flatten(json.AppiumAUT || json.hierarchy || json);
  return nodes
    .filter(n => n.type || n['@_type'])
    .map(n => ({
      type: n['@_type'] || n.type || '',
      name: n['@_name'] || '',
      label: n['@_label'] || '',
      enabled: (n['@_enabled'] || '') !== 'false',
      visible: (n['@_visible'] || '') !== 'false',
      x: n['@_x'] ? +n['@_x'] : null,
      y: n['@_y'] ? +n['@_y'] : null,
      width: n['@_width'] ? +n['@_width'] : null,
      height: n['@_height'] ? +n['@_height'] : null
    }))
    .filter(e => e.enabled && e.visible && e.width && e.height)
    .filter(e => /XCUIElementType(Button|Cell|Link|Switch|TextField|StaticText)/.test(e.type))
    .map(e => ({ ...e, rect: { x: e.x, y: e.y, w: e.width, h: e.height, cx: Math.round(e.x + e.width / 2), cy: Math.round(e.y + e.height / 2) } }));
}

module.exports = { extractClickableAndroid, extractClickableIOS };
