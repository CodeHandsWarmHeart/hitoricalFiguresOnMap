/**
 * 人物轨迹模块（封装 ChinaMap）
 * 新交互：点击时间轴节点时调用
 */

window.CharacterPath = (function() {

  /**
   * 点击一个 timeline node 时：画上一个→当前的单段虚线 + 气泡
   * @param {Object} character 当前人物
   * @param {Array} nodes character.nodes（已按年份排序）
   * @param {number} nodeIndex 当前被点击的 nodes 数组下标
   */
  function jumpToNode(character, nodes, nodeIndex) {
    if (!nodes || nodes.length === 0) return;
    const curr = nodes[nodeIndex];
    if (!curr) return;

    // 找上一个节点（要有 province+city）
    let prev = null;
    for (let i = nodeIndex - 1; i >= 0; i--) {
      const p = nodes[i];
      if (p.coord || (p.province && p.city)) { prev = p; break; }
    }

    ChinaMap.clearAllMarks();
    ChinaMap.drawSegment(character, prev, curr);
  }

  function clear() {
    ChinaMap.clearAllMarks();
  }

  return {
    jumpToNode,
    clear,
  };
})();
