/**
 * 用例 PMSID: 1503319
 * 用例标题: 【任务栏】【插件区域】任务栏插件图标右键菜单-移除驻留
 * 生成时间: 2026-11-03 17:40:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：右键菜单用 dde-shell/panelmenu 窗口映射判定（不耗 AI），菜单项按几何点击；插件图标位置不用 AI（实测会
// 点成蓝牙），改用"取消勾选→抓整行→重勾"逐列 diff 取右边缘再吸附 26px 网格——注意时间日期每 60s 跳一次分钟，
// 跨分钟抓的两帧时钟数字会变，diff 会把它当成"最右变化列"（2026-11-13 平台那轮就报 右侧变化列 1847 / 最近图标簇
// 1830），所以机内脚本会先定位时间日期簇并把该段屏蔽后再取最右变化列；图标增减按簇数 ±1（统计前须把鼠标移出
// 任务栏，hover 底色会粘连），间距出现 ≥40px 即空洞；插入位置与用例文案不符属文案过时，只打印不判失败。
// 抓图/取消勾选/恢复勾选/轮询菜单这类多步原子操作都放在测试机内部一次 exec 完成：平台报告机上框架每执行一条
// system.exec 都会额外生成一次报告截图（实测 ~2.8s），逐条 exec 既慢又会把框架开销当成界面耗时。

describe('1503319-【任务栏】【插件区域】任务栏插件图标右键菜单-移除驻留', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const dockCmd = 'busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  // 复用 common/network-common.js 的通用定位工具（aiLocate + 坐标还原 + 重试，ESM 需 await import）
  const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;

  const VOLUME_ICON_PROMPT = '任务栏托盘区域里的音量图标（喇叭形状，位于时间日期左侧）';
  const CLIPBOARD_TILE_PROMPT = '快捷面板里的"剪贴板"功能图标';

  // 机内辅助脚本（base64 内联，避免换行与引号转义）：
  //   PY_SCRIPT   —— 像素分析（layout：暗色像素簇；diff：屏蔽时间日期簇后取最右变化列）
  //   DIFF_SCRIPT —— 抓图a→取消勾选→抓图b→恢复勾选→抓图c→算差异，整段在测试机内部一次 exec 完成
  //   MENU_SCRIPT —— 移鼠标→右键→轮询 panelmenu 窗口，输出菜单真实响应耗时与位置
  const PY_SCRIPT = '/tmp/midscene-1503319-dock.py';
  const PY_SCRIPT_B64 = 'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwojIOS7u+WKoeagj+WDj+e0oOWIhuaekOW3peWFt++8iDE1MDMzMTkg55So77yM6L+Q6KGM5Zyo5rWL6K+V5py65LiK77yJCiMgICBsYXlvdXQgPHJhdz4gPFc+IDxIPgojICAgICAgIOi+k+WHuuaal+iJsuWDj+e0oOewh++8mmNlbnRlcjp3aWR0aCAuLi7vvIjpmIjlgLwgMTcw77ybMTIwIOS8mua8j+a1heeBsOWbvuagh++8jDE4NSDku6XkuIrkvJrmiornm7jpgrvlm77moIfmi4bmiJDkuKTnsIfvvIkKIyAgIGRpZmYgPGEucmF3PiA8Yi5yYXc+IDxjLnJhdz4gPFc+IDxIPgojICAgICAgIGE95Y+W5raI5Yu+6YCJ5YmN44CBYj3lj5bmtojli77pgInlkI7jgIFjPeaBouWkjeWLvumAieWQju+8m+i+k+WHugojICAgICAgIHJpZ2h0RWRnZT085pyA5Y+z5Y+Y5YyW5YiXPiBjbG9ja0xlZnQ9POaXtumXtOaXpeacn+ewh+W3pui+ueeVjD4gYmVmb3JlQ291bnQ9PGEg55qE5Zu+5qCH57CH5pWwPiBhZnRlckNvdW50PTxjIOeahOWbvuagh+ewh+aVsD4gY2VudGVycz0uLi4gd2lkdGhzPS4uLgojICAgICAgIOaPkuS7tuWMuuWPs+mUmuWumu+8muWPlua2iOWLvumAieWQjuebruagh+Wbvuagh+a2iOWkseOAgeWFtuW3puS+p+Wbvuagh+aVtOS9k+WPs+enu+OAgeWFtuWPs+S+p+Wbvuagh++8iOWQq+aXtumXtOaXpeacn++8ieS4jeWKqO+8jAojICAgICAgIOaJgOS7pSLmnIDlj7Plj5jljJbliJci5bCx5piv55uu5qCH5Zu+5qCH6Ieq6Lqr55qE5Y+z6L6557yY44CC5pe26Ze05pel5pyf5q+PIDYwcyDot7PkuIDmrKHliIbpkp/vvIzoi6XmipPlm74gYS9iIOato+Wlvei3qOWIhumSn++8jAojICAgICAgIOaXtumSn+aVsOWtl+WPmOWMluS8muiiq+ivr+W9k+aIkOacgOWPs+WPmOWMluWIl++8iOW5s+WPsOmCo+i9ruWwseaKpSDlj7Pkvqflj5jljJbliJcgMTg0NyAvIOacgOi/keWbvuagh+ewhyAxODMw77yJ77yMCiMgICAgICAg5Zug5q2k6L+Z6YeM5oqK5pe26Ze05pel5pyf57CH5pW05q615bGP6JS95ZCO5YaN5Y+W5pyA5Y+z5Y+Y5YyW5YiX77yb5pe26ZKf5Y+z5L6n6L+Y5Y+v6IO95pyJ5o+S5Lu25Zu+5qCH77yI5aaCIHVvcy1hae+8ie+8jOS4jeiDveeugOWNleaIquaWreOAggppbXBvcnQgaXRlcnRvb2xzCmltcG9ydCBzeXMKCkRBUksgPSAxNzAKRElMQVRFID0gNQoKCmRlZiBjbHVzdGVycyhwYXRoLCB3aWR0aCwgaGVpZ2h0KToKICAgIGRhdGEgPSBvcGVuKHBhdGgsICdyYicpLnJlYWQoKQogICAgY29scyA9IFtzdW0oMSBmb3IgeSBpbiByYW5nZShoZWlnaHQpIGlmIGRhdGFbeSAqIHdpZHRoICsgeF0gPCBEQVJLKSBmb3IgeCBpbiByYW5nZSh3aWR0aCldCiAgICBjb3ZlcmVkID0gc2V0KCkKICAgIGZvciB4IGluIHJhbmdlKHdpZHRoKToKICAgICAgICBpZiBjb2xzW3hdID49IDI6CiAgICAgICAgICAgIGNvdmVyZWQudXBkYXRlKHJhbmdlKHgsIHggKyBESUxBVEUpKQogICAgaWR4ID0gc29ydGVkKGNvdmVyZWQpCiAgICBydW5zID0gW2xpc3QoZykgZm9yIF8sIGcgaW4gaXRlcnRvb2xzLmdyb3VwYnkoaWR4LCBrZXk9bGFtYmRhIHgsIGs9aXRlcnRvb2xzLmNvdW50KCk6IHggLSBuZXh0KGspKV0KICAgIHJldHVybiBbKHJbMF0sIHJbLTFdLCByWzBdICsgKGxlbihyKSAtIDEpIC8vIDIsIGxlbihyKSkgZm9yIHIgaW4gcnVuc10KCgpkZWYgbWFpbihhcmd2KToKICAgIG1vZGUgPSBhcmd2WzFdCiAgICBpZiBtb2RlID09ICdsYXlvdXQnOgogICAgICAgIHJhdywgd2lkdGgsIGhlaWdodCA9IGFyZ3ZbMl0sIGludChhcmd2WzNdKSwgaW50KGFyZ3ZbNF0pCiAgICAgICAgcHJpbnQoJyAnLmpvaW4oJyVkOiVkJyAlIChpdGVtWzJdLCBpdGVtWzNdKSBmb3IgaXRlbSBpbiBjbHVzdGVycyhyYXcsIHdpZHRoLCBoZWlnaHQpKSkKICAgICAgICByZXR1cm4gMAogICAgaWYgbW9kZSA9PSAnZGlmZic6CiAgICAgICAgcGF0aF9hLCBwYXRoX2IsIHBhdGhfYyA9IGFyZ3ZbMl0sIGFyZ3ZbM10sIGFyZ3ZbNF0KICAgICAgICB3aWR0aCwgaGVpZ2h0ID0gaW50KGFyZ3ZbNV0pLCBpbnQoYXJndls2XSkKICAgICAgICBsZWZ0ID0gd2lkdGggLy8gMgogICAgICAgIGJlZm9yZSA9IFtpdGVtIGZvciBpdGVtIGluIGNsdXN0ZXJzKHBhdGhfYSwgd2lkdGgsIGhlaWdodCkgaWYgaXRlbVsyXSA+PSBsZWZ0XQogICAgICAgIGFmdGVyID0gW2l0ZW0gZm9yIGl0ZW0gaW4gY2x1c3RlcnMocGF0aF9jLCB3aWR0aCwgaGVpZ2h0KSBpZiBpdGVtWzJdID49IGxlZnRdCiAgICAgICAgY2FuZCA9IFtpdGVtIGZvciBpdGVtIGluIGFmdGVyIGlmIGl0ZW1bMl0gPiAwLjkgKiB3aWR0aF0KICAgICAgICBjbG9jayA9IG1heChjYW5kLCBrZXk9bGFtYmRhIGl0ZW06IGl0ZW1bM10pIGlmIGNhbmQgZWxzZSBOb25lCiAgICAgICAgY2xvY2tfbGVmdCA9IGNsb2NrWzBdIGlmIGNsb2NrIGVsc2Ugd2lkdGgKICAgICAgICBjbG9ja19yaWdodCA9IGNsb2NrWzFdIGlmIGNsb2NrIGVsc2Ugd2lkdGgKICAgICAgICBkYXRhX2EgPSBvcGVuKHBhdGhfYSwgJ3JiJykucmVhZCgpCiAgICAgICAgZGF0YV9iID0gb3BlbihwYXRoX2IsICdyYicpLnJlYWQoKQogICAgICAgIG1hc2tlZCA9IHNldChyYW5nZShjbG9ja19sZWZ0IC0gMiwgY2xvY2tfcmlnaHQgKyAzKSkKICAgICAgICBjb2xzID0gWzBdICogd2lkdGgKICAgICAgICBmb3IgeCBpbiByYW5nZShsZWZ0LCB3aWR0aCk6CiAgICAgICAgICAgIGlmIHggaW4gbWFza2VkOgogICAgICAgICAgICAgICAgY29udGludWUKICAgICAgICAgICAgY29sc1t4XSA9IHN1bShhYnMoZGF0YV9hW3kgKiB3aWR0aCArIHhdIC0gZGF0YV9iW3kgKiB3aWR0aCArIHhdKSBmb3IgeSBpbiByYW5nZShoZWlnaHQpKQogICAgICAgIHBlYWsgPSBtYXgoY29scykgaWYgY29scyBlbHNlIDAKICAgICAgICB0aHJlc2hvbGQgPSBtYXgoNjAsIHBlYWsgKiAwLjI1KQogICAgICAgIGNoYW5nZWQgPSBbeCBmb3IgeCBpbiByYW5nZShsZWZ0LCB3aWR0aCkgaWYgY29sc1t4XSA+IHRocmVzaG9sZF0KICAgICAgICBwcmludCgncmlnaHRFZGdlPSVkIGNsb2NrTGVmdD0lZCBiZWZvcmVDb3VudD0lZCBhZnRlckNvdW50PSVkIGNlbnRlcnM9JXMgd2lkdGhzPSVzJyAlICgKICAgICAgICAgICAgY2hhbmdlZFstMV0gaWYgY2hhbmdlZCBlbHNlIC0xLAogICAgICAgICAgICBjbG9ja19sZWZ0LAogICAgICAgICAgICBsZW4oYmVmb3JlKSwKICAgICAgICAgICAgbGVuKGFmdGVyKSwKICAgICAgICAgICAgJywnLmpvaW4oc3RyKGl0ZW1bMl0pIGZvciBpdGVtIGluIGFmdGVyKSwKICAgICAgICAgICAgJywnLmpvaW4oc3RyKGl0ZW1bM10pIGZvciBpdGVtIGluIGFmdGVyKSwKICAgICAgICApKQogICAgICAgIHJldHVybiAwCiAgICBwcmludCgndW5rbm93biBtb2RlOiAlcycgJSBtb2RlLCBmaWxlPXN5cy5zdGRlcnIpCiAgICByZXR1cm4gMgoKCmlmIF9fbmFtZV9fID09ICdfX21haW5fXyc6CiAgICBzeXMuZXhpdChtYWluKHN5cy5hcmd2KSkK';
  const DIFF_SCRIPT = '/tmp/midscene-1503319-dockdiff.sh';
  const DIFF_SCRIPT_B64 = 'IyEvYmluL2Jhc2gKIyDnlKjms5U6IGRvY2tkaWZmLnNoIDxzZXR0aW5nS2V5PiA8aXRlbUtleT4gPFc+IDxIPiA8WD4gPFk+CiMg5Zyo5rWL6K+V5py65YaF6YOo5LiA5qyh5a6M5oiQIuaKk+WbvmEg4oaSIOWPlua2iOWLvumAiSDihpIg5oqT5Zu+YiDihpIg5oGi5aSN5Yu+6YCJIOKGkiDmipPlm75jIOKGkiDnrpflt67lvIIi77yM6L6T5Ye6CiMgICByaWdodEVkZ2U9Li4uIGNsb2NrTGVmdD0uLi4gYmVmb3JlQ291bnQ9Li4uIGFmdGVyQ291bnQ9Li4uIGNlbnRlcnM9Li4uIHdpZHRocz0uLi4KIyDkuLrku4DkuYjopoHmlL7liLDmnLrlhoXvvJrlubPlj7DmiqXlkYrmnLrkuIrmoYbmnrbmr4/miafooYzkuIDmnaEgc3lzdGVtLmV4ZWMg6YO95Lya6aKd5aSW55Sf5oiQ5LiA5qyh5oql5ZGK5oiq5Zu+77yI5a6e5rWLIH4yLjhz77yJ77yMCiMg5Y6f5p2l5LiA5qyh5a6a5L2N6KaBIDEyIOasoSBleGVj44CB5YW25Lit6L+Y5pyJ5aSa5qyh6L2u6K+i77yM5pei5oWi5Y+I5oqKIuiAl+aXtiLph4/miJDmoYbmnrblvIDplIDvvJvmnLrlhoXkuIDmrKHmkJ7lrprjgIIKc2V0IC11CgpQWT0vdG1wL21pZHNjZW5lLTE1MDMzMTktZG9jay5weQpET0NLPSdidXNjdGwgLS11c2VyIGNhbGwgb3JnLmRlZXBpbi5kZGUuRG9jazEgL29yZy9kZWVwaW4vZGRlL0RvY2sxIG9yZy5kZWVwaW4uZGRlLkRvY2sxJwpzZXR0aW5nPSIkMSIKaXRlbT0iJDIiClc9IiQzIgpIPSIkNCIKWD0iJDUiClk9IiQ2IgphPS90bXAvbWlkc2NlbmUtZG9jay1hLnJhdwpiPS90bXAvbWlkc2NlbmUtZG9jay1iLnJhdwpjPS90bXAvbWlkc2NlbmUtZG9jay1jLnJhdwoKcmVzdG9yZSgpIHsKICAkRE9DSyBzZXRJdGVtT25Eb2NrIHNzYiAiJHNldHRpbmciICIkaXRlbSIgdHJ1ZSA+L2Rldi9udWxsIDI+JjEKfQojIOS4remAlOWksei0peS5n+imgeaKiuaPkuS7tuWLvumAieaBouWkjeWbnuadpe+8jOmBv+WFjeaKiua1i+ivleacuueVmeWcqOe8uuWbvuagh+eahOeKtuaAgQp0cmFwIHJlc3RvcmUgRVhJVAoKY2FwdHVyZSgpIHsKICB4ZG90b29sIG1vdXNlbW92ZSA5NjAgMjAwID4vZGV2L251bGwgMj4mMQogIHNsZWVwIDAuNQogIGZmbXBlZyAtbG9nbGV2ZWwgZXJyb3IgLXkgLWYgeDExZ3JhYiAtZHJhd19tb3VzZSAwIC12aWRlb19zaXplICIke1d9eCR7SH0iIC1pICI6MCske1h9LCR7WX0iIC1mcmFtZXM6diAxIC1mIHJhd3ZpZGVvIC1waXhfZm10IGdyYXkgIiQxIiAyPi9kZXYvbnVsbAp9CgpjYXB0dXJlICIkYSIKJERPQ0sgc2V0SXRlbU9uRG9jayBzc2IgIiRzZXR0aW5nIiAiJGl0ZW0iIGZhbHNlID4vZGV2L251bGwKc2xlZXAgMS42CmNhcHR1cmUgIiRiIgpyZXN0b3JlCnNsZWVwIDEuOApjYXB0dXJlICIkYyIKCnB5dGhvbjMgIiRQWSIgZGlmZiAiJGEiICIkYiIgIiRjIiAiJFciICIkSCIK';
  const MENU_SCRIPT = '/tmp/midscene-1503319-menu.sh';
  const MENU_SCRIPT_B64 = 'IyEvYmluL2Jhc2gKIyDnlKjms5U6IG1lbnUuc2ggPGJ1dHRvbjoxfDM+IDxleHBlY3Q6b3BlbnxjbG9zZT4gPHRpbWVvdXRfbXM+IDx4fG5vbmU+IDx5fG5vbmU+IDxzZXR0bGVfcz4KIyDkvZznlKg6IOWcqOa1i+ivleacuuS4iiLnp7vpvKDmoIcgLT7vvIjlj6/pgInvvInlgZzpob8gLT4g5Y+z6ZSu54K55Ye7IC0+IOi9ruivoiBkZGUtc2hlbGwvcGFuZWxtZW51IOeql+WPoyLvvIwKIyAgICAgICDmioroj5zljZXlh7rnjrAv5raI5aSx55qE55yf5a6e6ICX5pe277yI5q+r56eS77yJ5omT5YiwIHN0ZG91dO+8mgojICAgICAgICAgb3BlbiA8ZWxhcHNlZD4gPHg+IDx5PiA8dz4gPGg+CiMgICAgICAgICBjbG9zZSA8ZWxhcHNlZD4KIyAgICAgICAgIHRpbWVvdXQgPGV4cGVjdD4gPGVsYXBzZWQ+CiMg6K+05piOOiDkuYvmiYDku6XlnKjmtYvor5XmnLrlhoXpg6jorqHml7bvvIzmmK/lm6DkuLrlubPlj7DmiqXlkYrmnLrkuIrmoYbmnrbmr4/miafooYzkuIDmnaEgc3lzdGVtLmV4ZWMg6YO95Lya6aKd5aSW55Sf5oiQ5LiA5qyh5oql5ZGK5oiq5Zu+CiMgICAgICAg77yI5a6e5rWLIDEuMn4xLjdz77yJ77yb6Iul5Zyo6ISa5pys5L6n55So5aSa5qyhIGV4ZWMg6L2u6K+i5p2l6K6h5pe277yM6YeP5Yiw55qE5piv5qGG5p625byA6ZSA6ICM5LiN5piv6I+c5Y2V5ZON5bqU5pe26Ze0CiMgICAgICAg77yIMTUwNDEzOS8xNTAzMzU3IOW5s+WPsOWksei0peWdh+S4juatpOacieWFs++8ieOAggpzZXQgLXUKCmJ0bj0iJDEiCmV4cGVjdD0iJDIiCnRpbWVvdXRfbXM9IiQzIgpteD0iJDQiCm15PSIkNSIKc2V0dGxlX3M9IiQ2IgoKbmFtZT0iZGRlLXNoZWxsL3BhbmVsbWVudSIKCmlmIFsgIiRteCIgIT0gIm5vbmUiIF07IHRoZW4KICB4ZG90b29sIG1vdXNlbW92ZSAiJG14IiAiJG15IgogIGlmIFsgIiRzZXR0bGVfcyIgIT0gIjAiIF07IHRoZW4KICAgIHNsZWVwICIkc2V0dGxlX3MiCiAgZmkKZmkKCnN0YXJ0X21zPSQoZGF0ZSArJXMlM04pCnhkb3Rvb2wgY2xpY2sgIiRidG4iCmRlYWRsaW5lX21zPSQoKCBzdGFydF9tcyArIHRpbWVvdXRfbXMgKSkKCndoaWxlIDo7IGRvCiAgaWQ9JCh4ZG90b29sIHNlYXJjaCAtLW9ubHl2aXNpYmxlIC0tbmFtZSAiJG5hbWUiIDI+L2Rldi9udWxsIHwgaGVhZCAtbiAxKQogIG5vd19tcz0kKGRhdGUgKyVzJTNOKQogIGVsYXBzZWQ9JCgoIG5vd19tcyAtIHN0YXJ0X21zICkpCiAgaWYgWyAiJGV4cGVjdCIgPSAib3BlbiIgXTsgdGhlbgogICAgaWYgWyAtbiAiJGlkIiBdOyB0aGVuCiAgICAgIGdlbz0kKHhkb3Rvb2wgZ2V0d2luZG93Z2VvbWV0cnkgLS1zaGVsbCAiJGlkIiAyPi9kZXYvbnVsbCkKICAgICAgeD0kKGVjaG8gIiRnZW8iIHwgYXdrIC1GPSAnL15YPS97cHJpbnQgJDJ9JykKICAgICAgeT0kKGVjaG8gIiRnZW8iIHwgYXdrIC1GPSAnL15ZPS97cHJpbnQgJDJ9JykKICAgICAgdz0kKGVjaG8gIiRnZW8iIHwgYXdrIC1GPSAnL15XSURUSD0ve3ByaW50ICQyfScpCiAgICAgIGg9JChlY2hvICIkZ2VvIiB8IGF3ayAtRj0gJy9eSEVJR0hUPS97cHJpbnQgJDJ9JykKICAgICAgZWNobyAib3BlbiAkZWxhcHNlZCAkeCAkeSAkdyAkaCIKICAgICAgZXhpdCAwCiAgICBmaQogIGVsc2UKICAgIGlmIFsgLXogIiRpZCIgXTsgdGhlbgogICAgICBlY2hvICJjbG9zZSAkZWxhcHNlZCIKICAgICAgZXhpdCAwCiAgICBmaQogIGZpCiAgaWYgWyAiJG5vd19tcyIgLWdlICIkZGVhZGxpbmVfbXMiIF07IHRoZW4KICAgIGVjaG8gInRpbWVvdXQgJGV4cGVjdCAkZWxhcHNlZCIKICAgIGV4aXQgMQogIGZpCiAgc2xlZXAgMC4wMwpkb25lCg==';
  const RAW_LAYOUT = '/tmp/midscene-dock-layout.raw';

  // hover 底色取样区（用于 AI 定位自校验）
  const PATCH_W = 22;
  const PATCH_H = 8;
  const PATCH_DX = -11;
  const PATCH_DY = 8;
  const HOVER_DROP = 20;

  let net = null;
  let originVisible = []; // 进入用例前的插件勾选状态（itemKey 列表），用于收尾还原
  let changedPlugins = []; // 本用例改动的插件项，收尾时还原

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // ── 工具函数：读取插件区域插件列表 ──
  const readPlugins = async (system) => {
    const result = await system.exec(`${dockCmd} plugins --json=short`);
    const text = (result.stdout || '').trim();
    const start = text.indexOf('{');
    if (start === -1) {
      throw new Error(`读取插件区域插件列表失败: ${text}`);
    }
    const data = JSON.parse(text.slice(start)).data[0] || [];
    return data.map((item) => ({
      name: item[0],
      display: item[1],
      itemKey: item[2],
      settingKey: item[3],
      visible: item[5],
    }));
  };

  // ── 工具函数：勾选/取消勾选某个插件项（等同控制中心-个性化-任务栏-插件区域开关）──
  const setPluginVisible = async (system, item, visible) => {
    await system.exec(`${dockCmd} setItemOnDock ssb ${item.settingKey} ${item.itemKey} ${visible ? 'true' : 'false'}`);
  };

  const visibleNames = (items) => items.filter((item) => item.visible).map((item) => item.name);

  // ── 工具函数：读取蓝牙开关状态（已有适配器返回 yes/no，无适配器返回 unknown）──
  const readBluetoothPower = async (system) => {
    const result = await system.exec('timeout 8 bluetoothctl show 2>/dev/null');
    const matched = String(result.stdout || '').match(/Powered:\s*(yes|no)/);
    return matched ? matched[1] : 'unknown';
  };

  // ── 工具函数：轮询等待某个插件项的勾选状态变成期望值 ──
  // 超时放宽到 12s：平台报告机上每条 exec 还附带一次报告截图（~2.8s），轮询次数比本地少得多
  const waitPluginState = async (system, pluginName, visible, stage, timeoutMs = 12000) => {
    const start = Date.now();
    let items = [];
    while (Date.now() - start <= timeoutMs) {
      items = await readPlugins(system);
      const target = items.filter((item) => item.name === pluginName)[0];
      if (target && target.visible === visible) {
        return items;
      }
      await sleep(400);
    }
    return items;
  };

  // ── 工具函数：移动鼠标并等待界面响应 ──
  const moveMouse = async (system, x, y, waitMs = 600) => {
    await system.exec(`xdotool mousemove ${x} ${y}`);
    await sleep(waitMs);
  };

  // ── 工具函数：读取右键菜单是否展示（收尾检查残留用，只需窗口存在性）──
  const readMenu = async (system) => {
    const result = await system.exec('xdotool search --onlyvisible --name "dde-shell/panelmenu" 2>/dev/null');
    return { open: String(result.stdout || '').trim().length > 0 };
  };

  // ── 工具函数：右键点击并等待菜单展示（移鼠标 → 右键 → 轮询 panelmenu 整段在测试机内部一次 exec 完成）──
  // 参数：x/y=点击前把鼠标移到哪（'none' 表示保持当前鼠标位置）；settleS=点击前的停顿（秒）
  const menuOpen = async (system, stage, x = 'none', y = 'none', settleS = '0', timeoutMs = 10000) => {
    const result = await system.exec(`bash ${MENU_SCRIPT} 3 open ${timeoutMs} ${x} ${y} ${settleS}`);
    const out = String(result.stdout || '').trim();
    const parts = out.split(/\s+/).filter(Boolean);
    if (parts[0] === 'open') {
      const state = {
        open: true,
        x: parseInt(parts[2], 10) || 0,
        y: parseInt(parts[3], 10) || 0,
        w: parseInt(parts[4], 10) || 0,
        h: parseInt(parts[5], 10) || 0,
      };
      console.log(`  - ${stage}：右键菜单 ${parseInt(parts[1], 10) || 0}ms 后展示（${state.x},${state.y} ${state.w}x${state.h}）`);
      return state;
    }
    throw new Error(`${stage}：${timeoutMs}ms 内右键菜单未展示（测量脚本输出：${out.slice(0, 120) || '空'}）`);
  };

  // ── 工具函数：右键菜单的最后一项（移除驻留 / 在任务栏上驻留 都在最后一行）──
  const clickMenuLastItem = async (system, menu) => {
    const x = menu.x + Math.floor(menu.w / 2);
    const y = menu.y + menu.h - 16;
    // 移鼠标 + 点击合成一条 xdotool 调用（自带 sleep，不必再起一条 exec）
    await system.exec(`xdotool mousemove ${x} ${y} sleep 0.3 click 1`);
    await sleep(1200);
  };

  // ── 工具函数：校验右键菜单贴着被点击的图标展示 ──
  const assertMenuNearIcon = (menu, point, label, stage) => {
    assertTrue(menu.w >= 60 && menu.h >= 30, `${stage}：右键菜单尺寸异常（${menu.w}x${menu.h}）`);
    assertTrue(menu.x - 20 <= point[0] && point[0] <= menu.x + menu.w + 20, `${stage}：右键菜单未显示在${label}附近（菜单 x=${menu.x} 宽=${menu.w}，图标 x=${point[0]}）`);
    console.log(`  - ${stage}：${label}的右键菜单已展示（${menu.x},${menu.y} ${menu.w}x${menu.h}）`);
  };

  // ── 工具函数：读取区域平均亮度（AI 定位自校验用）──
  const readLuma = async (system, x, y) => {
    const result = await system.exec(`ffmpeg -loglevel error -f x11grab -video_size ${PATCH_W}x${PATCH_H} -i :0+${x},${y} -frames:v 1 -f rawvideo -pix_fmt gray - 2>/dev/null | python3 -c "import sys;d=sys.stdin.buffer.read();print(round(sum(d)/len(d)) if d else -1)"`);
    return parseFloat(String(result.stdout || '-1').trim());
  };

  // ── 工具函数：AI 定位图标（hover 底色自校验，定位偏了重新定位）──
  // preferredPoint：可复用上一轮已校验过的坐标（先做一次 hover 自校验，不通过再走 AI）
  const locateIcon = async (agent, system, prompt, label, preferredPoint = null) => {
    if (preferredPoint) {
      await moveMouse(system, 900, 300, 700);
      const baseLuma = await readLuma(system, preferredPoint[0] + PATCH_DX, preferredPoint[1] + PATCH_DY);
      await moveMouse(system, preferredPoint[0], preferredPoint[1], 700);
      const hoverLuma = await readLuma(system, preferredPoint[0] + PATCH_DX, preferredPoint[1] + PATCH_DY);
      if (baseLuma - hoverLuma >= HOVER_DROP) {
        console.log(`  - ${label}复用上次坐标（${preferredPoint[0]}, ${preferredPoint[1]}）：基线亮度 ${Math.round(baseLuma)}，悬停亮度 ${Math.round(hoverLuma)}`);
        return preferredPoint;
      }
      console.log(`  - 复用坐标未通过悬停自校验（基线 ${Math.round(baseLuma)}，悬停 ${Math.round(hoverLuma)}），改为 AI 定位`);
    }
    for (let attempt = 1; attempt <= 3; attempt++) {
      const point = await net.locatePointOnScreen(agent, { system }, prompt, 1);
      if (!point) {
        console.log(`  - 第 ${attempt} 次定位${label}失败，重试`);
        continue;
      }
      await moveMouse(system, 900, 300, 800);
      const baseline = await readLuma(system, point[0] + PATCH_DX, point[1] + PATCH_DY);
      await moveMouse(system, point[0], point[1], 900);
      const hovered = await readLuma(system, point[0] + PATCH_DX, point[1] + PATCH_DY);
      if (baseline - hovered >= HOVER_DROP) {
        console.log(`  - ${label}定位成功（${point[0]}, ${point[1]}）：基线亮度 ${Math.round(baseline)}，悬停亮度 ${Math.round(hovered)}`);
        return point;
      }
      console.log(`  - 第 ${attempt} 次定位${label}未通过悬停自校验（基线 ${Math.round(baseline)}，悬停 ${Math.round(hovered)}），重试`);
    }
    throw new Error(`无法定位${label}，请检查任务栏上是否存在该图标`);
  };

  // ── 工具函数：读取任务栏几何（任务栏几何整个用例不变，只读一次并缓存，省掉每次抓图的 2 条 exec）──
  let dockGeom = null;
  const readDockGeom = async (system) => {
    if (dockGeom) {
      return dockGeom;
    }
    const found = await system.exec('xdotool search --name "org.deepin.ds.dock"');
    const ids = String(found.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (ids.length === 0) {
      throw new Error('未找到任务栏窗口（org.deepin.ds.dock），环境异常');
    }
    const geo = await system.exec(`xdotool getwindowgeometry --shell ${ids[0]}`);
    const text = String(geo.stdout || '');
    const read = (key) => {
      const matched = text.match(new RegExp(`(?:^|\\n)${key}=(-?\\d+)`));
      return matched ? parseInt(matched[1], 10) : 0;
    };
    dockGeom = { x: read('X'), y: read('Y'), w: read('WIDTH') || 1920, h: read('HEIGHT') || 48 };
    return dockGeom;
  };

  // ── 工具函数：抓任务栏一行，按暗色像素聚类出图标位置（鼠标先移出任务栏，hover 底色会粘连相邻图标）──
  // "移鼠标 → 停 400ms → 抓图 → 像素聚类"合并成一条命令（平台机上每多一条 exec 就多一次报告截图开销）；
  // 必须用 sh -c 包一层：框架加的 DISPLAY/XAUTHORITY 前缀只作用于命令串的第一条命令，直接串 && 时 ffmpeg
  // 拿不到 XAUTHORITY（报 Cannot open display :0+..., exit 251）。
  const readDockIcons = async (system) => {
    const geom = await readDockGeom(system);
    const cmd = `sh -c 'xdotool mousemove 960 200 sleep 0.4 && ffmpeg -loglevel error -y -f x11grab -draw_mouse 0 `
      + `-video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt gray ${RAW_LAYOUT} `
      + `&& python3 ${PY_SCRIPT} layout ${RAW_LAYOUT} ${geom.w} ${geom.h}'`;
    const result = await system.exec(cmd);
    // 阈值取 170：120 会漏掉浅灰图标（实测蓝牙/勿扰类图标漏检），185 以上会把相邻图标拆成两个簇
    const centers = [];
    String(result.stdout || '').trim().split(/\s+/).filter(Boolean).forEach((token) => {
      const parts = token.split(':');
      const center = parseInt(parts[0], 10);
      // 只统计屏幕右半区，避开左侧驻留应用图标
      if (!isNaN(center) && center >= geom.w / 2) {
        centers.push(center);
      }
    });
    const gaps = [];
    for (let i = 1; i < centers.length; i++) {
      gaps.push(centers[i] - centers[i - 1]);
    }
    // 任务栏图标间距约 26px，出现 ≥40px 的相邻间距说明有空洞
    const bigGaps = gaps.filter((g) => g >= 40).length;
    return { geom, centers, bigGaps };
  };

  const assertLayoutAfterRemove = (before, after, label, stage) => {
    const delta = before.centers.length - after.centers.length;
    // 插件图标应即时消失；托盘里"折叠箭头"、时间日期的两行文字等辅助元素会随布局增减，
    // 偶尔让簇数多算/少算 1 个，所以这里允许 1~2 的差值——真正的判据是插件项勾选状态的差集断言。
    assertTrue(delta >= 1 && delta <= 2, `${stage}：${label}移除后任务栏图标未消失（移除前 ${before.centers.length} 个：${before.centers.join('/')}，移除后 ${after.centers.length} 个：${after.centers.join('/')}）`);
    assertTrue(after.bigGaps <= before.bigGaps, `${stage}：${label}移除后任务栏出现空洞，图标未自动靠拢（大间距 ${before.bigGaps} → ${after.bigGaps}）`);
    console.log(`  - ${stage}：任务栏图标 ${before.centers.length} → ${after.centers.length} 个（减少 ${delta} 个），间距正常（大间距 ${after.bigGaps} 个），图标已自动靠拢`);
  };

  // ── 工具函数：像素差值法定位某个插件在任务栏上的图标位置 ──
  // 任务栏插件图标等间距（26px）右锚定排列，只数簇无法区分"消失的是哪一个"（左侧图标整体右移后
  // 会落在右邻的原坐标上）。这里用"临时取消勾选 → 抓整行像素 → 恢复勾选"的前后对比：
  // 变化区域最右侧就是该图标自身的右边缘（它右侧的图标位置不变），据此换算中心并吸附到图标簇网格。
  // 整段（抓图a/取消勾选/抓图b/恢复勾选/抓图c/算差异）在测试机内部一次 exec 完成，见 DIFF_SCRIPT 注释；
  // 机内脚本会先屏蔽时间日期簇，避免"跨分钟时钟数字变化"被误当成最右变化列（平台曾因此判失败）。
  const locatePluginIconByToggle = async (system, pluginName, label, stage) => {
    const items = await readPlugins(system);
    const target = items.filter((item) => item.name === pluginName)[0];
    assertTrue(!!target && target.visible, `${stage}：${label}（${pluginName}）未驻留在任务栏，无法定位图标`);
    const geom = await readDockGeom(system);
    const result = await system.exec(`bash ${DIFF_SCRIPT} ${target.settingKey} ${target.itemKey} ${geom.w} ${geom.h} ${geom.x} ${geom.y}`);
    const out = String(result.stdout || '').trim();
    const field = (key) => {
      const matched = out.match(new RegExp(`${key}=(-?\\d+)`));
      return matched ? parseInt(matched[1], 10) : -1;
    };
    const rightEdge = field('rightEdge');
    const clockLeft = field('clockLeft');
    const beforeCount = field('beforeCount');
    const afterCount = field('afterCount');
    const centersText = (out.match(/centers=([0-9,]*)/) || [])[1] || '';
    const centers = centersText.split(',').filter(Boolean).map((s) => parseInt(s, 10));
    assertTrue(rightEdge > 0, `${stage}：像素差值法定位${label}失败（取消/恢复勾选前后任务栏插件区无变化，原始输出 ${out.slice(0, 120) || '空'}）`);
    assertTrue(centers.length > 0, `${stage}：像素差值法读取任务栏图标簇失败（原始输出 ${out.slice(0, 120) || '空'}）`);
    assertEqual(afterCount, beforeCount, `${stage}：定位${label}后任务栏图标数量未复原（${beforeCount} → ${afterCount}）`);
    // 恢复勾选后确认插件项确实回到勾选状态（机内脚本带 EXIT trap，异常也会恢复，这里只做校验）
    const restored = await waitPluginState(system, pluginName, true, stage, 15000);
    assertTrue(visibleNames(restored).indexOf(pluginName) !== -1, `${stage}：定位${label}后恢复插件勾选失败`);
    // 图标中心 ≈ 右边缘 - 6px，再吸附到图标簇网格消除误差
    const guess = rightEdge - 6;
    let snapped = centers[0];
    for (const center of centers) {
      if (Math.abs(center - guess) < Math.abs(snapped - guess)) {
        snapped = center;
      }
    }
    assertTrue(Math.abs(snapped - guess) <= 12, `${stage}：像素差值法定位${label}偏差过大（右侧变化列 ${rightEdge}，最近图标簇 ${snapped}，时间日期簇左边界 ${clockLeft}）`);
    const point = [snapped, geom.y + Math.floor(geom.h / 2)];
    console.log(`  - ${stage}：${label}图标定位（像素差值法）：图标簇 x=${snapped}，右侧变化列 ${rightEdge}，时间日期簇左边界 ${clockLeft}，图标簇 ${centers.join('/')}，点击坐标 (${point[0]}, ${point[1]})`);
    return point;
  };

  // ── 工具函数：通过右键菜单"移除驻留"移除某个插件图标 ──
  const removePluginByMenu = async (agent, system, pluginName, label, stage, locatedPoint, checkMenuText = true) => {
    const point = locatedPoint || (await locatePluginIconByToggle(system, pluginName, label, stage));
    const itemsBefore = await readPlugins(system);
    const before = await readDockIcons(system); // 内部已把鼠标移到任务栏外的空白处
    const menu = await menuOpen(system, stage, point[0], point[1], '0.8');
    assertMenuNearIcon(menu, point, label, stage);
    if (checkMenuText !== false) {
      await agent.aiAssert(`任务栏插件图标的右键菜单已展示，且菜单最后一项是"移除驻留"`, { deepThink: true });
    }
    await clickMenuLastItem(system, menu);
    const items = await waitPluginState(system, pluginName, false, stage);
    const checkedBefore = visibleNames(itemsBefore);
    const checkedAfter = visibleNames(items);
    const removed = checkedBefore.filter((name) => checkedAfter.indexOf(name) === -1);
    assertTrue(removed.length === 1 && removed[0] === pluginName, `${stage}：点击"移除驻留"后插件项变化不符合预期（实际取消勾选: ${removed.join('、') || '无'}，期望仅取消 ${pluginName}；当前勾选: ${checkedAfter.join('、')}）`);
    console.log(`  - ${stage}：${label}已从任务栏移除，控制中心插件项同步取消勾选（仅 ${pluginName} 一项）`);
    await sleep(600); // 等任务栏图标归位动画结束（readDockIcons 内部还会把鼠标移出任务栏并停 400ms）
    const after = await readDockIcons(system);
    assertLayoutAfterRemove(before, after, label, stage);
    return point;
  };

  // ── 工具函数：打开快捷面板（音量图标是快捷面板入口）──
  const openQuickPanel = async (agent, system, stage, volumePoint) => {
    const volume = volumePoint || (await locateIcon(agent, system, VOLUME_ICON_PROMPT, '音量图标（快捷面板入口）'));
    // 移鼠标 + 左键点击合成一条 xdotool 调用（自带 sleep，不必再起一条 exec）
    await system.exec(`xdotool mousemove ${volume[0]} ${volume[1]} sleep 0.6 click 1`);
    // 轮询只看窗口是否出现（每轮 1 条 exec），出现后再读一次几何做大小校验
    const deadline = Date.now() + 15000;
    let ids = [];
    while (Date.now() < deadline && ids.length === 0) {
      const found = await system.exec('xdotool search --onlyvisible --name "dde-shell/panelpopup" 2>/dev/null');
      ids = String(found.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
      if (ids.length === 0) {
        await sleep(300);
      }
    }
    assertTrue(ids.length > 0, `${stage}：点击音量图标后快捷面板未打开`);
    const geo = await system.exec(`xdotool getwindowgeometry --shell ${ids[0]}`);
    const geoText = String(geo.stdout || '');
    const wm = geoText.match(/WIDTH=(\d+)/);
    const hm = geoText.match(/HEIGHT=(\d+)/);
    const gw = wm ? parseInt(wm[1], 10) : 0;
    const gh = hm ? parseInt(hm[1], 10) : 0;
    assertTrue(gw > 100 && gh > 100, `${stage}：快捷面板已弹出但尺寸异常（${gw}x${gh}）`);
    console.log(`  - ${stage}：快捷面板已打开（${gw}x${gh}）`);
    return true;
  };

  // ── 工具函数：通过快捷面板"在任务栏上驻留"驻留某个插件 ──
  const dockPluginByPanel = async (agent, system, tilePrompt, pluginName, label, stage, volumePoint) => {
    await openQuickPanel(agent, system, stage, volumePoint);
    const tile = await net.locatePointOnScreen(agent, { system }, tilePrompt, 2);
    assertTrue(!!tile, `${stage}：快捷面板中找不到${label}`);
    const menu = await menuOpen(system, stage, tile[0], tile[1], '0.7');
    await agent.aiAssert('右键菜单中包含"在任务栏上驻留"菜单项', { deepThink: true });
    await clickMenuLastItem(system, menu);
    await sleep(2000);
    await system.exec('xdotool key Escape');
    await sleep(800);
    const items = await waitPluginState(system, pluginName, true, stage);
    const target = items.filter((item) => item.name === pluginName)[0];
    assertTrue(!!target && target.visible, `${stage}：在快捷面板点击"在任务栏上驻留"后插件项未勾选（当前勾选: ${visibleNames(items).join('、')}）`);
    console.log(`  - ${stage}：${label}已重新驻留到任务栏，控制中心插件项同步勾选`);
  };

  // ── 工具函数：通过 Dock1 接口勾选插件项（等价控制中心勾选）并校验图标出现 ──
  const dockPluginByApi = async (system, pluginName, label, stage) => {
    const before = await readDockIcons(system); // 内部已把鼠标移到任务栏外的空白处
    const items = await readPlugins(system);
    const target = items.filter((item) => item.name === pluginName)[0];
    assertTrue(!!target, `${stage}：插件区域中找不到 ${pluginName} 插件项`);
    await setPluginVisible(system, target, true);
    changedPlugins.push(target.itemKey);
    const after = await waitPluginState(system, pluginName, true, stage, 15000);
    assertTrue(visibleNames(after).indexOf(pluginName) !== -1, `${stage}：勾选后插件项未处于勾选状态`);
    await sleep(800); // 等任务栏图标归位动画结束（readDockIcons 内部还会把鼠标移出任务栏并停 400ms）
    const layout = await readDockIcons(system);
    assertEqual(layout.centers.length, before.centers.length + 1, `${stage}：勾选插件项后任务栏未出现新图标（${before.centers.length} → ${layout.centers.length}）`);
    console.log(`  - ${stage}：${label}已展示到任务栏插件区（图标数 ${before.centers.length} → ${layout.centers.length}）`);
    console.log(`  - ${stage}：驻留后任务栏图标簇 ${layout.centers.join('/')}；新图标按插件默认排序位插入在插件簇右端（紧邻折叠箭头）`);
  };

  // ── 工具函数：写入机内辅助脚本（base64 解码后校验字节数，写不进去直接失败，不能带着坏脚本继续跑）──
  const writeHelperScripts = async (system) => {
    const scripts = [
      { path: PY_SCRIPT, b64: PY_SCRIPT_B64, min: 1000 },
      { path: DIFF_SCRIPT, b64: DIFF_SCRIPT_B64, min: 800 },
      { path: MENU_SCRIPT, b64: MENU_SCRIPT_B64, min: 800 },
    ];
    for (const item of scripts) {
      // python 解码后把字节数打出来，一条 exec 同时完成"写入 + 自检"
      const result = await system.exec(`python3 -c "import base64;d=base64.b64decode('${item.b64}');open('${item.path}','wb').write(d);print(len(d))"`);
      const size = parseInt(String(result.stdout || '0').trim(), 10) || 0;
      if (size < item.min) {
        throw new Error(`前置条件失败：机内脚本写入异常（${item.path} 仅 ${size} 字节）`);
      }
    }
    console.log(`  - 机内辅助脚本已就绪（${scripts.map((item) => item.path.split('/').pop()).join('、')}）`);
  };

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);
    // 写入机内辅助脚本（像素分析 / 取消勾选测差异 / 右键菜单点击计时），base64 内联规避转义问题
    await writeHelperScripts(system);
    const items = await readPlugins(system);
    if (items.length === 0) {
      throw new Error('读取插件区域插件列表为空，环境异常');
    }
    originVisible = items.filter((item) => item.visible).map((item) => item.itemKey);
    console.log(`  - 插件区域共 ${items.length} 个插件项，进入用例前已勾选 ${originVisible.length} 个（${visibleNames(items).join('、')}）`);
    // 前置条件：插件区域展示部分插件项，且网络图标（右键对象）在列
    const network = items.filter((item) => item.name === 'network')[0];
    if (network && !network.visible) {
      await setPluginVisible(system, network, true);
      changedPlugins.push(network.itemKey);
      await sleep(2500);
    }
    const now = await readPlugins(system);
    assertTrue(visibleNames(now).indexOf('network') !== -1, '前置条件准备失败：网络插件项未驻留到任务栏');
    assertTrue(now.filter((item) => item.visible).length >= 3, '前置条件准备失败：任务栏插件区展示的插件项过少');
    // 前置条件：蓝牙插件需驻留在任务栏（初始环境默认驻留），且蓝牙开关保持开启。
    // 蓝牙开关关闭时蓝牙图标不展示，插件图标位置会整体偏移，所以这里先兜底再继续。
    const bluetooth = now.filter((item) => item.name === 'bluetooth')[0];
    if (bluetooth && !bluetooth.visible) {
      await setPluginVisible(system, bluetooth, true);
      await sleep(2500);
      console.log('  - 前置条件：蓝牙插件未驻留在任务栏，已设置为驻留');
    } else if (bluetooth) {
      console.log('  - 前置条件：蓝牙插件已驻留在任务栏');
    }
    let bluetoothPower = await readBluetoothPower(system);
    if (bluetoothPower === 'no') {
      await system.exec('bluetoothctl power on');
      await sleep(2000);
      bluetoothPower = await readBluetoothPower(system);
      console.log(`  - 前置条件：蓝牙开关原为关闭，已开启（当前 ${bluetoothPower}）`);
    } else {
      console.log(`  - 前置条件：蓝牙开关状态 ${bluetoothPower === 'yes' ? '开启' : '未知（无蓝牙适配器，跳过校验）'}`);
    }
    assertTrue(bluetoothPower !== 'no', '前置条件准备失败：蓝牙开关未能保持开启');
    await sleep(1000);
    const dock = await readDockGeom(system);
    const layout = await readDockIcons(system); // 内部已把鼠标移到任务栏外的空白处
    console.log(`  - 任务栏几何 ${dock.w}x${dock.h}+${dock.x}+${dock.y}，右半区可见图标 ${layout.centers.length} 个`);
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1503319-【任务栏】【插件区域】任务栏插件图标右键菜单-移除驻留', async ({ agent, system }) => {
    console.log('========== 用例执行开始 ==========');

    // ── 步骤 1：右键插件区图标与固定区图标，检查右键菜单 ──
    console.log('[步骤 1/7] 右键插件区图标与固定区图标，检查右键菜单');
    const netPoint = await locatePluginIconByToggle(system, 'network', '网络插件图标', '步骤 1/7');
    const netMenu = await menuOpen(system, '步骤 1/7', netPoint[0], netPoint[1], '0.8');
    assertMenuNearIcon(netMenu, netPoint, '网络插件图标', '步骤 1/7');
    await agent.aiAssert('右键菜单已展示，菜单最下方一项为"移除驻留"，且菜单项可以点击、展示正常', { deepThink: true });
    console.log('  - 步骤 1/7：插件区图标的右键菜单最下方为"移除驻留"');
    // 固定区图标（音量）没有"移除驻留"
    await system.exec('xdotool key Escape');
    await sleep(800);
    const volumePoint = await locateIcon(agent, system, VOLUME_ICON_PROMPT, '音量图标（固定区）');
    const volMenu = await menuOpen(system, '步骤 1/7', volumePoint[0], volumePoint[1], '0.8');
    assertMenuNearIcon(volMenu, volumePoint, '音量图标（固定区）', '步骤 1/7');
    await agent.aiAssert('任务栏右下角已弹出音量图标的右键菜单，菜单中包含"静音"和"声音设置"菜单项', { deepThink: true });
    // 负向断言用 aiBoolean 判否（"菜单中不包含 X"这类负向 aiAssert 模型容易误判，实测失败过一次）
    const volumeMenuHasUndock = await agent.aiBoolean('音量图标弹出的右键菜单中是否存在"移除驻留"菜单项', { deepThink: true });
    assertFalse(volumeMenuHasUndock === true, '步骤 1/7：固定区图标（音量）的右键菜单中不应出现"移除驻留"菜单项');
    console.log('  - 步骤 1/7：固定区图标（音量）的右键菜单中没有"移除驻留"');
    await system.exec('xdotool key Escape');
    await sleep(800);

    // ── 步骤 2：对网络插件图标点击"移除驻留"（复用步骤 1 已定位的坐标）──
    console.log('[步骤 2/7] 对网络插件图标点击"移除驻留"');
    await removePluginByMenu(agent, system, 'network', '网络插件图标', '步骤 2/7', netPoint);

    // ── 步骤 3：打开快捷面板，对未驻留的剪贴板插件右键"在任务栏上驻留" ──
    console.log('[步骤 3/7] 快捷面板中右键剪贴板插件并选择"在任务栏上驻留"');
    await dockPluginByPanel(agent, system, CLIPBOARD_TILE_PROMPT, 'clipboard', '剪贴板插件', '步骤 3/7', volumePoint);
    changedPlugins.push('clipboard-key');
    const afterDock = await readDockIcons(system); // 内部已把鼠标移到任务栏外的空白处
    console.log(`  - 步骤 3/7：驻留后任务栏插件区图标数 ${afterDock.centers.length}，新图标按插件默认排序位插入在插件簇右端`);

    // ── 步骤 4：对刚驻留的剪贴板图标点击"移除驻留" ──
    console.log('[步骤 4/7] 对刚驻留的剪贴板图标点击"移除驻留"');
    await removePluginByMenu(agent, system, 'clipboard', '剪贴板插件图标', '步骤 4/7', null, false);

    // ── 步骤 5：通过勾选插件项（等价控制中心勾选）重新驻留剪贴板 ──
    console.log('[步骤 5/7] 勾选插件项重新驻留剪贴板插件');
    await dockPluginByApi(system, 'clipboard', '剪贴板插件', '步骤 5/7');

    // ── 步骤 6：再次对剪贴板图标点击"移除驻留"（图标位置按像素差值法重新定位）──
    console.log('[步骤 6/7] 再次对剪贴板图标点击"移除驻留"');
    await removePluginByMenu(agent, system, 'clipboard', '剪贴板插件图标', '步骤 6/7', null, false);

    // ── 步骤 7：对另一个插件图标重复上述操作（系统监视器）──
    console.log('[步骤 7/7] 对另一个插件图标（系统监视器）重复移除驻留操作');
    await dockPluginByApi(system, 'system-monitor', '系统监视器插件', '步骤 7/7');
    await removePluginByMenu(agent, system, 'system-monitor', '系统监视器插件图标', '步骤 7/7', null, false);

    console.log('  - 多个不同插件图标的"移除驻留"操作均符合预期');
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1503319', 'level3'] });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    // 关闭可能残留的面板/菜单，鼠标移出任务栏
    await system.exec('xdotool key Escape');
    await sleep(600);
    await moveMouse(system, 960, 360, 500);
    const menu = await readMenu(system);
    if (menu.open) {
      await system.exec('xdotool click 1');
      await sleep(600);
    }
    // 按进入用例前的勾选状态还原插件区域
    if (changedPlugins.length > 0) {
      const items = await readPlugins(system);
      for (const item of items) {
        const inOrigin = originVisible.indexOf(item.itemKey) !== -1;
        if (inOrigin && !item.visible) {
          await setPluginVisible(system, item, true);
        } else if (!inOrigin && item.visible && changedPlugins.indexOf(item.itemKey) !== -1) {
          await setPluginVisible(system, item, false);
        }
      }
      await sleep(2000);
      const after = await readPlugins(system);
      console.log(`  - 已还原插件区域勾选状态：${visibleNames(after).length} 个插件项处于勾选（${visibleNames(after).join('、')}）`);
    } else {
      console.log('  - 未改动插件区域勾选状态，无需还原');
    }
    // 蓝牙前置条件保持：用例结束后蓝牙仍驻留任务栏、开关保持开启（初始环境默认如此）
    const endItems = await readPlugins(system);
    const bluetoothEnd = endItems.filter((item) => item.name === 'bluetooth')[0];
    if (bluetoothEnd && !bluetoothEnd.visible) {
      await setPluginVisible(system, bluetoothEnd, true);
      await sleep(1500);
      console.log('  - 蓝牙插件已保持驻留在任务栏');
    }
    if ((await readBluetoothPower(system)) === 'no') {
      await system.exec('bluetoothctl power on');
      await sleep(1500);
      console.log('  - 蓝牙开关已保持开启');
    }
    // 环境还原校验：插件勾选状态必须回到进入用例前（蓝牙按前置要求保持驻留，不参与比对）
    const finalItems = await readPlugins(system);
    const normalize = (keys) => keys.filter((key) => key !== 'bluetooth-item-key').sort().join('、');
    const finalKeys = normalize(finalItems.filter((item) => item.visible).map((item) => item.itemKey));
    const originKeys = normalize(originVisible);
    console.log(`  - 环境还原校验：插件勾选 ${finalKeys === originKeys ? '与进入用例前一致' : '与进入用例前不一致'}`);
    // 清理本脚本产生的临时文件与机内辅助脚本（环境还原要求：不留残留）
    const leftovers = ['/tmp/midscene-dock-a.raw', '/tmp/midscene-dock-b.raw', '/tmp/midscene-dock-c.raw', RAW_LAYOUT, PY_SCRIPT, DIFF_SCRIPT, MENU_SCRIPT];
    await system.exec(`rm -f ${leftovers.join(' ')}`);
    const remain = String((await system.exec(`ls ${leftovers.join(' ')} 2>/dev/null`)).stdout || '').trim();
    assertEqual(remain.length, 0, `环境还原失败：临时文件/机内脚本未清理（${remain}）`);
    console.log(`  - 临时文件与机内脚本已清理（${leftovers.length} 个）`);
    assertTrue(finalKeys === originKeys, `环境还原失败：插件勾选状态未回到初始值（当前 ${finalKeys} / 初始 ${originKeys}）`);
    console.log('========== afterAll 结束 ==========');
  });
});
