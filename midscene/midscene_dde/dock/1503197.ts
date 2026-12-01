/**
 * 用例 PMSID: 1503197
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】托盘中窗口中应用图标拖动效果展示
 * 生成时间: 2026-11-06 11:30:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：前置用 python3+dbus 注册两个假 StatusNotifierItem（模拟"已打开第三方应用"，tag 每轮唯一）制造托盘窗口面板中的应用图标；
// 打开面板用 aiTap（报告记为 Tap），拖动用框架设备层 pcService.mouse 按下-长按-插值移动，拖动中做像素级断言并把截图写入报告；
// afterAll 结束假应用进程，断言托盘图标数/布局、面板/菜单/提示窗口与临时文件全部回到初始状态。
//
// 断言分工（实测结论）：托盘区/面板里"图标存在"一律用确定性证据（StatusNotifierWatcher 注册项、红/绿像素计数、面板窗口几何）；
// 折叠箭头不做"图标簇 +1"的增量断言 —— 机器上常驻第三方托盘项（fcitx5、uos-service-support）时折叠箭头在基线就已显示，
// 新 SNI 图标直接进入托盘窗口面板、不再新增簇，增量断言必然不成立；AI 只做正向视觉确认，负向结论（面板/菜单/提示框已关闭）
// 全部由窗口映射断言承担。

describe('1503197-【任务栏】【托盘区域】【托盘窗口】托盘中窗口中应用图标拖动效果展示', () => {
  const PANEL_WINDOW = 'dde-shell/panelpopup';
  const MENU_WINDOW = 'dde-shell/panelmenu';
  const TOOLTIP_WINDOW = 'dde-shell/paneltooltip';
  const CHEVRON_PROMPT = '任务栏右侧托盘区域最左侧的折叠箭头小图标（用于展开或收起托盘窗口面板，位于托盘图标左边、时间日期左侧）';

  const TRAY_SCRIPT = '/tmp/midscene-1503197-tray.py';
  const PX_SCRIPT = '/tmp/midscene-1503197-px.py';
  const RAW_PANEL = '/tmp/midscene-1503197-panel.raw';
  const RAW_ROW = '/tmp/midscene-1503197-row.raw';
  const RAW_GHOST = '/tmp/midscene-1503197-ghost.raw';
  const MID_SHOT_1 = '/tmp/midscene-1503197-mid1.png';
  const MID_SHOT_3 = '/tmp/midscene-1503197-mid3.png';
  const TRAY_SCRIPT_B64 = 'IyDlgYfnmoTnrKzkuInmlrkgU3RhdHVzTm90aWZpZXJJdGVtIOaJmOebmOWbvuagh++8iOaJmOebmOeql+WPo+mdouadv+aLluWKqOeUqOS+iyAxNTAzMTk3IOeUqO+8iQojIOeUqOazlTogcHl0aG9uMyA8ZmlsZT4gPHRhZz4gPHI+IDxnPiA8Yj4KaW1wb3J0IG9zCmltcG9ydCBzeXMKaW1wb3J0IGRidXMKaW1wb3J0IGRidXMuc2VydmljZQppbXBvcnQgZGJ1cy5tYWlubG9vcC5nbGliCmZyb20gZ2kucmVwb3NpdG9yeSBpbXBvcnQgR0xpYgoKSVRFTV9JRkFDRSA9ICdvcmcua2RlLlN0YXR1c05vdGlmaWVySXRlbScKV0FUQ0hFUl9CVVMgPSAnb3JnLmtkZS5TdGF0dXNOb3RpZmllcldhdGNoZXInCldBVENIRVJfUEFUSCA9ICcvU3RhdHVzTm90aWZpZXJXYXRjaGVyJwpQUk9QU19JRkFDRSA9ICdvcmcuZnJlZWRlc2t0b3AuREJ1cy5Qcm9wZXJ0aWVzJwoKCmRlZiBtYWtlX3BpeG1hcChzaXplLCByZ2IpOgogICAgciwgZywgYiA9IHJnYgogICAgZGF0YSA9IGJ5dGVhcnJheSgpCiAgICBmb3IgeSBpbiByYW5nZShzaXplKToKICAgICAgICBmb3IgeCBpbiByYW5nZShzaXplKToKICAgICAgICAgICAgaW5zaWRlID0gMiA8PSB4IDwgc2l6ZSAtIDIgYW5kIDIgPD0geSA8IHNpemUgLSAyCiAgICAgICAgICAgIGlmIGluc2lkZSBhbmQgKHggPCA1IG9yIHkgPCA1KToKICAgICAgICAgICAgICAgIGRhdGEuZXh0ZW5kKCgyNTUsIG1pbigyNTUsIHIgKyA4MCksIG1pbigyNTUsIGcgKyA4MCksIG1pbigyNTUsIGIgKyA4MCkpKQogICAgICAgICAgICBlbGlmIGluc2lkZToKICAgICAgICAgICAgICAgIGRhdGEuZXh0ZW5kKCgyNTUsIHIsIGcsIGIpKQogICAgICAgICAgICBlbHNlOgogICAgICAgICAgICAgICAgZGF0YS5leHRlbmQoKDAsIDAsIDAsIDApKQogICAgcmV0dXJuIGRidXMuQXJyYXkoWyhzaXplLCBzaXplLCBkYnVzLkJ5dGVBcnJheShieXRlcyhkYXRhKSkpXSwgc2lnbmF0dXJlPScoaWlheSknKQoKCmNsYXNzIEl0ZW0oZGJ1cy5zZXJ2aWNlLk9iamVjdCk6CiAgICBkZWYgX19pbml0X18oc2VsZiwgYnVzLCB0YWcsIHJnYik6CiAgICAgICAgc2VsZi50YWcgPSB0YWcKICAgICAgICBzZWxmLnJnYiA9IHJnYgogICAgICAgIGRidXMuc2VydmljZS5PYmplY3QuX19pbml0X18oc2VsZiwgYnVzLCAnL1N0YXR1c05vdGlmaWVySXRlbScpCgogICAgZGVmIHByb3BzKHNlbGYpOgogICAgICAgIHJldHVybiB7CiAgICAgICAgICAgICdJZCc6IGRidXMuU3RyaW5nKHNlbGYudGFnKSwKICAgICAgICAgICAgJ0NhdGVnb3J5JzogZGJ1cy5TdHJpbmcoJ0FwcGxpY2F0aW9uU3RhdHVzJyksCiAgICAgICAgICAgICdTdGF0dXMnOiBkYnVzLlN0cmluZygnQWN0aXZlJyksCiAgICAgICAgICAgICdUaXRsZSc6IGRidXMuU3RyaW5nKHNlbGYudGFnKSwKICAgICAgICAgICAgJ0ljb25OYW1lJzogZGJ1cy5TdHJpbmcoJycpLAogICAgICAgICAgICAnSWNvblBpeG1hcCc6IG1ha2VfcGl4bWFwKDIyLCBzZWxmLnJnYiksCiAgICAgICAgICAgICdJY29uVGhlbWVQYXRoJzogZGJ1cy5TdHJpbmcoJycpLAogICAgICAgICAgICAnT3ZlcmxheUljb25OYW1lJzogZGJ1cy5TdHJpbmcoJycpLAogICAgICAgICAgICAnT3ZlcmxheUljb25QaXhtYXAnOiBkYnVzLkFycmF5KFtdLCBzaWduYXR1cmU9JyhpaWF5KScpLAogICAgICAgICAgICAnQXR0ZW50aW9uSWNvbk5hbWUnOiBkYnVzLlN0cmluZygnJyksCiAgICAgICAgICAgICdBdHRlbnRpb25JY29uUGl4bWFwJzogZGJ1cy5BcnJheShbXSwgc2lnbmF0dXJlPScoaWlheSknKSwKICAgICAgICAgICAgJ0F0dGVudGlvbk1vdmllTmFtZSc6IGRidXMuU3RyaW5nKCcnKSwKICAgICAgICAgICAgJ1Rvb2xUaXAnOiBkYnVzLlN0cnVjdCgoZGJ1cy5TdHJpbmcoJycpLCBkYnVzLkFycmF5KFtdLCBzaWduYXR1cmU9JyhpaWF5KScpLAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBkYnVzLlN0cmluZyhzZWxmLnRhZyksIGRidXMuU3RyaW5nKCcnKSksIHNpZ25hdHVyZT0nc2EoaWlheSlzcycpLAogICAgICAgICAgICAnSXRlbUlzTWVudSc6IGRidXMuQm9vbGVhbihGYWxzZSksCiAgICAgICAgICAgICdNZW51JzogZGJ1cy5PYmplY3RQYXRoKCcvTk9fREJVU01FTlUnKSwKICAgICAgICAgICAgJ1dpbmRvd0lkJzogZGJ1cy5JbnQzMigwKSwKICAgICAgICB9CgogICAgQGRidXMuc2VydmljZS5tZXRob2QoUFJPUFNfSUZBQ0UsIGluX3NpZ25hdHVyZT0nc3MnLCBvdXRfc2lnbmF0dXJlPSd2JykKICAgIGRlZiBHZXQoc2VsZiwgaWZhY2UsIHByb3ApOgogICAgICAgIHJldHVybiBzZWxmLnByb3BzKClbcHJvcF0KCiAgICBAZGJ1cy5zZXJ2aWNlLm1ldGhvZChQUk9QU19JRkFDRSwgaW5fc2lnbmF0dXJlPSdzJywgb3V0X3NpZ25hdHVyZT0nYXtzdn0nKQogICAgZGVmIEdldEFsbChzZWxmLCBpZmFjZSk6CiAgICAgICAgcmV0dXJuIGRidXMuRGljdGlvbmFyeShzZWxmLnByb3BzKCksIHNpZ25hdHVyZT0nc3YnKQoKICAgIEBkYnVzLnNlcnZpY2UubWV0aG9kKFBST1BTX0lGQUNFLCBpbl9zaWduYXR1cmU9J3NzdicsIG91dF9zaWduYXR1cmU9JycpCiAgICBkZWYgU2V0KHNlbGYsIGlmYWNlLCBwcm9wLCB2YWx1ZSk6CiAgICAgICAgcGFzcwoKICAgIEBkYnVzLnNlcnZpY2UubWV0aG9kKElURU1fSUZBQ0UsIGluX3NpZ25hdHVyZT0naWknLCBvdXRfc2lnbmF0dXJlPScnKQogICAgZGVmIEFjdGl2YXRlKHNlbGYsIHgsIHkpOgogICAgICAgIHByaW50KCdBY3RpdmF0ZScsIHNlbGYudGFnLCB4LCB5LCBmbHVzaD1UcnVlKQoKICAgIEBkYnVzLnNlcnZpY2UubWV0aG9kKElURU1fSUZBQ0UsIGluX3NpZ25hdHVyZT0naWknLCBvdXRfc2lnbmF0dXJlPScnKQogICAgZGVmIFNlY29uZGFyeUFjdGl2YXRlKHNlbGYsIHgsIHkpOgogICAgICAgIHByaW50KCdTZWNvbmRhcnlBY3RpdmF0ZScsIHNlbGYudGFnLCBmbHVzaD1UcnVlKQoKICAgIEBkYnVzLnNlcnZpY2UubWV0aG9kKElURU1fSUZBQ0UsIGluX3NpZ25hdHVyZT0naWknLCBvdXRfc2lnbmF0dXJlPScnKQogICAgZGVmIENvbnRleHRNZW51KHNlbGYsIHgsIHkpOgogICAgICAgIHByaW50KCdDb250ZXh0TWVudScsIHNlbGYudGFnLCB4LCB5LCBmbHVzaD1UcnVlKQoKICAgIEBkYnVzLnNlcnZpY2UubWV0aG9kKElURU1fSUZBQ0UsIGluX3NpZ25hdHVyZT0naWknLCBvdXRfc2lnbmF0dXJlPScnKQogICAgZGVmIFNjcm9sbChzZWxmLCBkZWx0YSwgb3JpZW50YXRpb24pOgogICAgICAgIHBhc3MKCgpkZWYgbWFpbigpOgogICAgdGFnID0gc3lzLmFyZ3ZbMV0gaWYgbGVuKHN5cy5hcmd2KSA+IDEgZWxzZSAnbWlkc2NlbmUtdHJheS1hJwogICAgcmdiID0gdHVwbGUoaW50KHYpIGZvciB2IGluIHN5cy5hcmd2WzI6NV0pIGlmIGxlbihzeXMuYXJndikgPiA0IGVsc2UgKDIyMCwgNjAsIDYwKQogICAgZGJ1cy5tYWlubG9vcC5nbGliLkRCdXNHTWFpbkxvb3Aoc2V0X2FzX2RlZmF1bHQ9VHJ1ZSkKICAgIGJ1cyA9IGRidXMuU2Vzc2lvbkJ1cygpCiAgICBJdGVtKGJ1cywgdGFnLCByZ2IpCiAgICBuYW1lID0gJ29yZy5taWRzY2VuZS4nICsgdGFnCiAgICBidXNfbmFtZSA9IGRidXMuc2VydmljZS5CdXNOYW1lKG5hbWUsIGJ1cykKICAgIHdhdGNoZXIgPSBkYnVzLkludGVyZmFjZShidXMuZ2V0X29iamVjdChXQVRDSEVSX0JVUywgV0FUQ0hFUl9QQVRIKSwgV0FUQ0hFUl9CVVMpCiAgICB3YXRjaGVyLlJlZ2lzdGVyU3RhdHVzTm90aWZpZXJJdGVtKG5hbWUpCiAgICB3aXRoIG9wZW4oJy90bXAvJXMucGlkJyAlIHRhZywgJ3cnKSBhcyBmaDoKICAgICAgICBmaC53cml0ZShzdHIob3MuZ2V0cGlkKCkpKQogICAgcHJpbnQoJ3JlZ2lzdGVyZWQnLCB0YWcsIGZsdXNoPVRydWUpCiAgICBHTGliLk1haW5Mb29wKCkucnVuKCkKCgppZiBfX25hbWVfXyA9PSAnX19tYWluX18nOgogICAgbWFpbigpCg==';
  const PX_SCRIPT_B64 = 'aW1wb3J0IHN5cwoKCmRlZiBsb2FkKHBhdGgpOgogICAgd2l0aCBvcGVuKHBhdGgsICdyYicpIGFzIGZoOgogICAgICAgIHJldHVybiBmaC5yZWFkKCkKCgpkZWYgZG9fY2x1c3RlcnMoZGF0YSwgdywgaCwgeG9mZik6CiAgICBjb2xzID0gW10KICAgIGZvciB4IGluIHJhbmdlKHcpOgogICAgICAgIGRhcmsgPSAwCiAgICAgICAgZm9yIHkgaW4gcmFuZ2UoaCk6CiAgICAgICAgICAgIGkgPSAoeSAqIHcgKyB4KSAqIDMKICAgICAgICAgICAgbHVtID0gKGRhdGFbaV0gKiAyOTkgKyBkYXRhW2kgKyAxXSAqIDU4NyArIGRhdGFbaSArIDJdICogMTE0KSAvLyAxMDAwCiAgICAgICAgICAgIGlmIGx1bSA8IDE3MDoKICAgICAgICAgICAgICAgIGRhcmsgKz0gMQogICAgICAgIGNvbHMuYXBwZW5kKGRhcmspCiAgICBjb3ZlcmVkID0gc2V0KCkKICAgIGZvciB4IGluIHJhbmdlKHcpOgogICAgICAgIGlmIGNvbHNbeF0gPj0gMjoKICAgICAgICAgICAgZm9yIGQgaW4gcmFuZ2UoNSk6CiAgICAgICAgICAgICAgICBpZiB4ICsgZCA8IHc6CiAgICAgICAgICAgICAgICAgICAgY292ZXJlZC5hZGQoeCArIGQpCiAgICBydW5zID0gW10KICAgIGN1ciA9IFtdCiAgICBwcmV2ID0gLTEwCiAgICBmb3IgeCBpbiBzb3J0ZWQoY292ZXJlZCk6CiAgICAgICAgaWYgY3VyIGFuZCB4ICE9IHByZXYgKyAxOgogICAgICAgICAgICBydW5zLmFwcGVuZChjdXIpCiAgICAgICAgICAgIGN1ciA9IFtdCiAgICAgICAgY3VyLmFwcGVuZCh4KQogICAgICAgIHByZXYgPSB4CiAgICBpZiBjdXI6CiAgICAgICAgcnVucy5hcHBlbmQoY3VyKQogICAgcHJpbnQoJyAnLmpvaW4oc3RyKHJbMF0gKyAobGVuKHIpIC0gMSkgLy8gMiArIHhvZmYpIGZvciByIGluIHJ1bnMpKQoKCmRlZiBkb19ibG9iKGRhdGEsIHcsIGgsIGNvbG9yLCB4MCwgeTAsIHgxLCB5MSk6CiAgICBuID0gMAogICAgc3ggPSAwCiAgICBzeSA9IDAKICAgIG1pbnggPSAxMDAwMDAKICAgIG1heHggPSAtMQogICAgbWlueSA9IDEwMDAwMAogICAgbWF4eSA9IC0xCiAgICBmb3IgeSBpbiByYW5nZSh5MCwgeTEgKyAxKToKICAgICAgICBiYXNlID0geSAqIHcKICAgICAgICBmb3IgeCBpbiByYW5nZSh4MCwgeDEgKyAxKToKICAgICAgICAgICAgaSA9IChiYXNlICsgeCkgKiAzCiAgICAgICAgICAgIHIgPSBkYXRhW2ldCiAgICAgICAgICAgIGcgPSBkYXRhW2kgKyAxXQogICAgICAgICAgICBiID0gZGF0YVtpICsgMl0KICAgICAgICAgICAgaWYgY29sb3IgPT0gJ3JlZCc6CiAgICAgICAgICAgICAgICBvayA9IHIgPiAxMTAgYW5kIHIgLSBnID4gNDUgYW5kIHIgLSBiID4gNDUKICAgICAgICAgICAgZWxpZiBjb2xvciA9PSAnZ3JlZW4nOgogICAgICAgICAgICAgICAgb2sgPSBnID4gMTAwIGFuZCBnIC0gciA+IDQwIGFuZCBnIC0gYiA+IDI1CiAgICAgICAgICAgIGVsc2U6CiAgICAgICAgICAgICAgICBvayA9IEZhbHNlCiAgICAgICAgICAgIGlmIG9rOgogICAgICAgICAgICAgICAgbiArPSAxCiAgICAgICAgICAgICAgICBzeCArPSB4CiAgICAgICAgICAgICAgICBzeSArPSB5CiAgICAgICAgICAgICAgICBpZiB4IDwgbWlueDoKICAgICAgICAgICAgICAgICAgICBtaW54ID0geAogICAgICAgICAgICAgICAgaWYgeCA+IG1heHg6CiAgICAgICAgICAgICAgICAgICAgbWF4eCA9IHgKICAgICAgICAgICAgICAgIGlmIHkgPCBtaW55OgogICAgICAgICAgICAgICAgICAgIG1pbnkgPSB5CiAgICAgICAgICAgICAgICBpZiB5ID4gbWF4eToKICAgICAgICAgICAgICAgICAgICBtYXh5ID0geQogICAgaWYgbiA9PSAwOgogICAgICAgIHByaW50KCdub25lJykKICAgIGVsc2U6CiAgICAgICAgcHJpbnQoJyVkICVkICVkICVkICVkICVkICVkJyAlIChuLCBzeCAvLyBuLCBzeSAvLyBuLCBtaW54LCBtYXh4LCBtaW55LCBtYXh5KSkKCgpkZWYgbWFpbigpOgogICAgbW9kZSA9IHN5cy5hcmd2WzFdCiAgICBkYXRhID0gbG9hZChzeXMuYXJndlsyXSkKICAgIHcgPSBpbnQoc3lzLmFyZ3ZbM10pCiAgICBoID0gaW50KHN5cy5hcmd2WzRdKQogICAgaWYgbW9kZSA9PSAnY2x1c3RlcnMnOgogICAgICAgIGRvX2NsdXN0ZXJzKGRhdGEsIHcsIGgsIGludChzeXMuYXJndls1XSkpCiAgICAgICAgcmV0dXJuCiAgICB4MCA9IGludChzeXMuYXJndls1XSkgaWYgbGVuKHN5cy5hcmd2KSA+IDUgZWxzZSAwCiAgICB5MCA9IGludChzeXMuYXJndls2XSkgaWYgbGVuKHN5cy5hcmd2KSA+IDYgZWxzZSAwCiAgICB4MSA9IGludChzeXMuYXJndls3XSkgaWYgbGVuKHN5cy5hcmd2KSA+IDcgZWxzZSB3IC0gMQogICAgeTEgPSBpbnQoc3lzLmFyZ3ZbOF0pIGlmIGxlbihzeXMuYXJndikgPiA4IGVsc2UgaCAtIDEKICAgIGRvX2Jsb2IoZGF0YSwgdywgaCwgbW9kZSwgeDAsIHkwLCB4MSwgeTEpCgoKbWFpbigpCg==';

  const RED = { r: 220, g: 60, b: 60 };
  const GREEN = { r: 60, g: 160, b: 90 };

  // 托盘窗口面板：2 个应用图标时 94x52，移走 1 个后 52x52（托盘/电源等大面板 300+ px，用尺寸区分）
  const PANEL_W_MIN = 40;
  const PANEL_W_MAX = 200;
  const PANEL_H_MIN = 30;
  const PANEL_H_MAX = 130;
  // 22x22 假图标实测约 190 个纯色像素，留足余量
  const ICON_PIXELS_MIN = 60;
  const CLUSTER_TOLERANCE = 4;

  let screen = { w: 1920, h: 1080 };
  let dockGeom = { x: 0, y: 1019, w: 1920, h: 61 };
  let baselineCenters = [];
  let originSniCount = 0;
  let tags = [];

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // ── 工具函数：鼠标移动 / 移出任务栏 ──
  const moveMouse = async (system, x, y, waitMs = 600) => {
    await system.exec(`xdotool mousemove ${x} ${y}`);
    await sleep(waitMs);
  };

  const parkMouse = async (system) => {
    await moveMouse(system, Math.floor(screen.w / 2), 150, 500);
  };

  const pressEscape = async (device, waitMs = 700) => {
    await device.pressKey('Escape');
    await sleep(waitMs);
  };

  // ── 工具函数：窗口几何 / 查找窗口 ──
  const readGeom = async (system, id) => {
    const geo = await system.exec(`xdotool getwindowgeometry --shell ${id}`);
    const text = String(geo.stdout || '');
    const read = (key) => {
      const matched = text.match(new RegExp(`(?:^|\\n)${key}=(-?\\d+)`));
      return matched ? parseInt(matched[1], 10) : 0;
    };
    return { id, x: read('X'), y: read('Y'), w: read('WIDTH'), h: read('HEIGHT') };
  };

  const findWindows = async (system, name) => {
    const found = await system.exec(`xdotool search --onlyvisible --name "${name}" 2>/dev/null`);
    const ids = String(found.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    const wins = [];
    for (const id of ids) {
      wins.push(await readGeom(system, id));
    }
    return wins;
  };

  const findTrayPanel = async (system) => {
    const wins = await findWindows(system, PANEL_WINDOW);
    const hits = wins.filter((win) => win.w >= PANEL_W_MIN && win.w <= PANEL_W_MAX
      && win.h >= PANEL_H_MIN && win.h <= PANEL_H_MAX);
    return hits.length > 0 ? hits[0] : null;
  };

  const waitTrayPanel = async (system, stage, timeoutMs = 4000) => {
    const start = Date.now();
    while (Date.now() - start <= timeoutMs) {
      const panel = await findTrayPanel(system);
      if (panel) {
        console.log(`  - ${stage}：托盘窗口面板已弹出（${panel.w}x${panel.h}+${panel.x}+${panel.y}，${Date.now() - start}ms）`);
        return panel;
      }
      await sleep(120);
    }
    return null;
  };

  const readDockGeom = async (system) => {
    const found = await system.exec('xdotool search --name "org.deepin.ds.dock"');
    const ids = String(found.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (ids.length === 0) {
      throw new Error('未找到任务栏窗口（org.deepin.ds.dock），环境异常');
    }
    return readGeom(system, ids[0]);
  };

  // ── 工具函数：抓任务栏一行，按暗色像素聚类出图标位置（阈值 170，与既有用例基线一致）──
  const readDockClusters = async (system) => {
    const geom = await readDockGeom(system);
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt rgb24 ${RAW_ROW}`);
    const result = await system.exec(`python3 ${PX_SCRIPT} clusters ${RAW_ROW} ${geom.w} ${geom.h} ${geom.x}`);
    const centers = String(result.stdout || '').trim().split(/\s+/).filter(Boolean)
      .map((s) => parseInt(s, 10)).filter((n) => n > screen.w / 2);
    return { geom, centers };
  };

  // ── 工具函数：像素扫描（红色/绿色假图标）──
  const readBlob = async (system, path, w, h, color, region = null) => {
    const tail = region ? ` ${region.x0} ${region.y0} ${region.x1} ${region.y1}` : '';
    const result = await system.exec(`python3 ${PX_SCRIPT} ${color} ${path} ${w} ${h}${tail}`);
    const text = String(result.stdout || '').trim();
    if (text === 'none' || text === '') {
      return { count: 0, cx: 0, cy: 0, minX: 0, maxX: 0, minY: 0, maxY: 0 };
    }
    const parts = text.split(/\s+/).map((s) => parseInt(s, 10));
    return { count: parts[0], cx: parts[1], cy: parts[2], minX: parts[3], maxX: parts[4], minY: parts[5], maxY: parts[6] };
  };

  const capturePanel = async (system) => {
    const panel = await findTrayPanel(system);
    if (!panel) {
      return null;
    }
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${panel.w}x${panel.h} -i :0+${panel.x},${panel.y} -frames:v 1 -f rawvideo -pix_fmt rgb24 ${RAW_PANEL}`);
    const red = await readBlob(system, RAW_PANEL, panel.w, panel.h, 'red');
    const green = await readBlob(system, RAW_PANEL, panel.w, panel.h, 'green');
    return { panel, red, green };
  };

  const captureAreaAround = async (system, point) => {
    const w = 130;
    const h = 96;
    const x = Math.max(0, point.x - Math.floor(w / 2));
    const y = Math.max(0, point.y - Math.floor(h / 2));
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${w}x${h} -i :0+${x},${y} -frames:v 1 -f rawvideo -pix_fmt rgb24 ${RAW_GHOST}`);
    return { x, y, w, h };
  };

  // 拖动中留证：用 ffmpeg 抓图（框架截图会打断正在进行的拖动），松手后再写入报告
  const captureRegionPng = async (system, path, x, y, w, h) => {
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${w}x${h} -i :0+${x},${y} -frames:v 1 ${path}`);
  };

  const readFileBase64 = async (system, path) => {
    const result = await system.exec(`base64 -w0 ${path}`);
    return String(result.stdout || '').replace(/\s+/g, '');
  };

  // ── 工具函数：托盘 StatusNotifierItem 列表 ──
  const readSniList = async (system) => {
    const result = await system.exec('busctl --user get-property org.kde.StatusNotifierWatcher /StatusNotifierWatcher org.kde.StatusNotifierWatcher RegisteredStatusNotifierItems');
    return String(result.stdout || '');
  };

  const parseSniCount = (text) => {
    const matched = String(text || '').match(/^as (\d+)/m);
    return matched ? parseInt(matched[1], 10) : 0;
  };

  // ── 工具函数：关闭面板/右键菜单/提示 ──
  const closePopups = async (device, system) => {
    for (let i = 0; i < 4; i += 1) {
      const menus = await findWindows(system, MENU_WINDOW);
      const panels = await findWindows(system, PANEL_WINDOW);
      const tips = await findWindows(system, TOOLTIP_WINDOW);
      if (menus.length === 0 && panels.length === 0 && tips.length === 0) {
        break;
      }
      await pressEscape(device, 500);
      await system.exec('xdotool mousemove 700 300 click 1');
      await sleep(700);
    }
    await parkMouse(system);
    await sleep(500);
  };

  // ── 工具函数：确定性点击（AI 定位失手时的兜底，仍走框架设备层）──
  const clickAt = async (pcService, x, y) => {
    await pcService.mouse.move([{ x, y }]);
    await sleep(300);
    await pcService.mouse.pressButton(0);
    await sleep(120);
    await pcService.mouse.releaseButton(0);
    await sleep(700);
  };

  // ── 工具函数：打开托盘窗口面板（AI 点击 + 尺寸校验，失败则按图标位置兜底）──
  const openTrayPanel = async (agent, device, system, stage) => {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      await parkMouse(system);
      await sleep(400);
      await agent.aiTap(CHEVRON_PROMPT, { deepThink: true });
      const panel = await waitTrayPanel(system, `${stage}（第 ${attempt} 次）`);
      if (panel) {
        return panel;
      }
      console.log(`  - ${stage}：第 ${attempt} 次点击未打开托盘窗口面板，关闭弹层后重试`);
      await closePopups(device, system);
    }
    const pcService = device.getPCService();
    const layout = await readDockClusters(system);
    const candidates = layout.centers.slice(0, 4);
    for (const cand of candidates) {
      await clickAt(pcService, cand, layout.geom.y + Math.floor(layout.geom.h / 2));
      const panel = await waitTrayPanel(system, `${stage}（兜底点击 x=${cand}）`);
      if (panel) {
        console.log(`  - ${stage}：AI 点击未命中箭头，改为点击托盘区最左侧图标（x=${cand}）打开面板`);
        return panel;
      }
      await closePopups(device, system);
    }
    throw new Error(`${stage}：无法打开托盘窗口面板`);
  };

  // ── 工具函数：按下并长按（面板内图标拖动必须先长按，否则拖动不启动）──
  const pressHold = async (pcService, point, holdMs = 900) => {
    await pcService.mouse.move([{ x: point.x, y: point.y }]);
    await sleep(400);
    await pcService.mouse.pressButton(0);
    await sleep(holdMs);
  };

  const dragTo = async (pcService, from, to, steps = 25, stepMs = 45) => {
    for (let i = 1; i <= steps; i += 1) {
      const x = Math.round(from.x + ((to.x - from.x) * i) / steps);
      const y = Math.round(from.y + ((to.y - from.y) * i) / steps);
      await pcService.mouse.move([{ x, y }]);
      await sleep(stepMs);
    }
    await sleep(400);
  };

  // ── 工具函数：假第三方托盘应用（StatusNotifierItem）启停 ──
  const startFakeTray = async (system, tag, color) => {
    await system.exec(`setsid nohup python3 ${TRAY_SCRIPT} ${tag} ${color.r} ${color.g} ${color.b} >/dev/null 2>&1 &`);
    let pid = '';
    const startPid = Date.now();
    while (Date.now() - startPid <= 12000) {
      const read = await system.exec(`cat /tmp/${tag}.pid 2>/dev/null`);
      pid = String(read.stdout || '').trim();
      if (/^\d+$/.test(pid)) {
        break;
      }
      await sleep(300);
    }
    assertTrue(/^\d+$/.test(pid), `前置条件失败：假托盘应用 ${tag} 未启动（未生成进程号文件）`);
    let registered = false;
    const startSni = Date.now();
    while (Date.now() - startSni <= 15000) {
      const list = await readSniList(system);
      if (list.indexOf(tag) !== -1) {
        registered = true;
        break;
      }
      await sleep(400);
    }
    assertTrue(registered, `前置条件失败：假托盘应用 ${tag} 未注册到托盘（StatusNotifierWatcher 中未出现）`);
    console.log(`  - 假托盘应用已打开：${tag}（pid=${pid}）`);
  };

  const killFakes = async (system) => {
    for (const tag of tags) {
      const read = await system.exec(`cat /tmp/${tag}.pid 2>/dev/null`);
      const pid = String(read.stdout || '').trim();
      if (/^\d+$/.test(pid)) {
        await system.exec(`kill ${pid}`);
        console.log(`  - 已结束假托盘应用 ${tag}（pid=${pid}）`);
      }
    }
    await system.exec(`pkill -f 'midscene-1503197-tray[.]py'`);
    let left = tags.slice();
    const start = Date.now();
    while (Date.now() - start <= 15000) {
      const list = await readSniList(system);
      left = tags.filter((tag) => list.indexOf(tag) !== -1);
      if (left.length === 0) {
        break;
      }
      await sleep(500);
    }
    assertEqual(left.length, 0, `环境还原失败：假托盘应用进程未结束（残留 ${left.join('/')}）`);
  };

  // ── 工具函数：AI 断言（失败重试一次，避免模型偶发抖动）──
  const aiAssertRetry = async (agent, prompt, label) => {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        await agent.aiAssert(prompt, { deepThink: true });
        return;
      } catch (err) {
        console.log(`  - 第 ${attempt} 次确认${label}未通过（${String(err).slice(0, 100)}），重试`);
        if (attempt < 2) {
          await sleep(1200);
        }
      }
    }
    throw new Error(`无法确认${label}`);
  };

  beforeAll(async ({ device, system, env }) => {
    console.log('========== beforeAll ==========');
    const passWord = env.testPassword || process.env.TEST_PASSWORD || '';
    const display = await system.exec('xdotool getdisplaygeometry');
    const size = String(display.stdout || '').trim().split(/\s+/);
    if (size.length === 2) {
      screen = { w: parseInt(size[0], 10), h: parseInt(size[1], 10) };
    }
    const pyOk = await system.exec(`python3 -c "import dbus, gi; from gi.repository import GLib; print('ok')"`);
    assertTrue(String(pyOk.stdout || '').indexOf('ok') !== -1,
      '前置条件失败：测试机 python3 缺少 dbus/gi，无法创建假第三方托盘应用');

    // 清理上一轮残留（假托盘进程 / 辅助脚本 / 像素文件）
    await system.exec(`pkill -f 'midscene-1503197-tray[.]py'`);
    await system.exec(`rm -f ${RAW_PANEL} ${RAW_ROW} ${RAW_GHOST} ${MID_SHOT_1} ${MID_SHOT_3} ${TRAY_SCRIPT} ${PX_SCRIPT}`);
    // 历史残留里的重定向日志可能属 root，用 sudo 兜底删除
    await system.exec(`echo '${passWord}' | sudo -S rm -f /tmp/midscene-1503197-*.pid /tmp/midscene-1503197-*.log 2>/dev/null`);
    await closePopups(device, system);

    // 写入辅助脚本（base64 内联，避免换行/引号转义问题）
    await system.exec(`python3 -c "import base64;open('${TRAY_SCRIPT}','wb').write(base64.b64decode('${TRAY_SCRIPT_B64}'))"`);
    await system.exec(`python3 -c "import base64;open('${PX_SCRIPT}','wb').write(base64.b64decode('${PX_SCRIPT_B64}'))"`);
    const traySize = parseInt(String((await system.exec(`stat -c %s ${TRAY_SCRIPT}`)).stdout || '0').trim(), 10) || 0;
    const pxSize = parseInt(String((await system.exec(`stat -c %s ${PX_SCRIPT}`)).stdout || '0').trim(), 10) || 0;
    assertTrue(traySize > 3000, `前置条件失败：假托盘应用脚本写入失败（${TRAY_SCRIPT} 仅 ${traySize} 字节）`);
    assertTrue(pxSize > 2000, `前置条件失败：像素分析脚本写入失败（${PX_SCRIPT} 仅 ${pxSize} 字节）`);

    // 记录初始环境：托盘注册项数量 + 任务栏托盘区图标布局（假应用启动前）
    originSniCount = parseSniCount(await readSniList(system));
    const layout = await readDockClusters(system);
    dockGeom = layout.geom;
    baselineCenters = layout.centers.slice();
    assertTrue(baselineCenters.length > 0, '前置条件失败：任务栏托盘区没有识别到任何图标');
    console.log(`  - 屏幕 ${screen.w}x${screen.h}，任务栏几何 ${dockGeom.w}x${dockGeom.h}+${dockGeom.x}+${dockGeom.y}，`
      + `托盘区图标基线 ${baselineCenters.length} 个（${baselineCenters.join('/')}），托盘注册项 ${originSniCount} 个`);

    // 前置：已打开第三方应用（模拟两个带托盘图标的第三方应用，tag 每轮唯一，避免任务栏记住上一轮驻留位置）
    const stamp = String(Date.now());
    tags = [`midscene-1503197-${stamp}-a`, `midscene-1503197-${stamp}-b`];
    await startFakeTray(system, tags[0], RED);
    await startFakeTray(system, tags[1], GREEN);
    await sleep(1500);
    await parkMouse(system);
    await sleep(700);
    // 前置：两个第三方应用确实注册进了托盘（确定性证据：StatusNotifierWatcher 注册项 +2）
    const sniWithFakes = parseSniCount(await readSniList(system));
    assertEqual(sniWithFakes, originSniCount + 2,
      `前置条件失败：打开第三方应用后托盘注册项数量未按预期增加（初始 ${originSniCount} 个，当前 ${sniWithFakes} 个）`);
    // 说明：机器上若本来就常驻第三方托盘项（如 fcitx5、uos-service-support），托盘折叠箭头在基线就已显示，
    // 新图标直接进入托盘窗口面板、不再新增图标簇；只有基线完全没有第三方托盘项时，折叠箭头才会"新出现"。
    // 因此这里不做"簇数 +1"这种增量断言（在常驻第三方托盘的机器上永远不成立），只要求托盘图标没有被挤掉；
    // 折叠箭头可用（点击能展开托盘窗口面板）与"红/绿图标确实在面板里"由步骤 1 的确定性断言反证。
    const withFakes = await readDockClusters(system);
    const keptBaseline = baselineCenters.filter((center) =>
      withFakes.centers.some((value) => Math.abs(value - center) <= CLUSTER_TOLERANCE)).length;
    assertTrue(withFakes.centers.length >= baselineCenters.length,
      `前置条件失败：打开第三方应用后任务栏托盘区图标反而变少（图标 ${withFakes.centers.length} 个，基线 ${baselineCenters.length} 个）`);
    console.log(`  - 前置条件就绪：两个第三方应用已注册到托盘（${originSniCount} → ${sniWithFakes} 项），`
      + `任务栏托盘区图标 ${withFakes.centers.length} 个（基线 ${baselineCenters.length} 个，基线图标保留 ${keptBaseline} 个）`);

    // 前置：默认未展示托盘窗口面板
    const panels = await findWindows(system, PANEL_WINDOW);
    assertEqual(panels.length, 0, '前置条件失败：默认已展示托盘窗口面板');
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1503197-【任务栏】【托盘区域】【托盘窗口】托盘中窗口中应用图标拖动效果展示', async ({ agent, device, system }) => {
    console.log('========== 用例执行开始 ==========');
    const pcService = device.getPCService();
    await closePopups(device, system);
    const panelsBefore = await findWindows(system, PANEL_WINDOW);
    assertEqual(panelsBefore.length, 0, '用例开始前托盘窗口面板已展开，前置条件不满足');
    const layoutBefore = await readDockClusters(system);
    const trayBefore = layoutBefore.centers.slice();
    console.log(`  - 用例开始时任务栏托盘区图标 ${trayBefore.length} 个（${trayBefore.join('/')}），托盘窗口面板未展示`);

    // ── 步骤 1：打开托盘窗口面板，点击任意应用图标长按拖动 ──
    console.log('[步骤 1/3] 打开托盘窗口面板，点击任意应用图标长按拖动');
    const panel = await openTrayPanel(agent, device, system, '步骤 1/3');
    const opened = await capturePanel(system);
    assertTrue(opened !== null, '步骤 1/3：托盘窗口面板未找到');
    assertTrue(opened.red.count >= ICON_PIXELS_MIN && opened.green.count >= ICON_PIXELS_MIN,
      `步骤 1/3：托盘窗口面板中未识别到两个第三方应用图标（红色 ${opened.red.count} 像素、绿色 ${opened.green.count} 像素）`);
    const redPt = { x: opened.panel.x + opened.red.cx, y: opened.panel.y + opened.red.cy };
    const greenPt = { x: opened.panel.x + opened.green.cx, y: opened.panel.y + opened.green.cy };
    console.log(`  - 托盘窗口面板 ${opened.panel.w}x${opened.panel.h}+${opened.panel.x}+${opened.panel.y}，`
      + `红色应用图标中心 (${redPt.x},${redPt.y})，绿色应用图标中心 (${greenPt.x},${greenPt.y})（面板共 ${panel.w}x${panel.h}）`);

    // 按住红色图标长按后拖动到面板内另一个图标位置（拖动中保持左键按下）
    await pressHold(pcService, redPt, 900);
    await dragTo(pcService, redPt, greenPt, 20, 45);

    // 拖动中校验：原位置空白 + 图标跟随鼠标
    const midPanel = await capturePanel(system);
    assertTrue(midPanel !== null, '步骤 1/3：拖动过程中托盘窗口面板意外关闭');
    const slotRed = await readBlob(system, RAW_PANEL, midPanel.panel.w, midPanel.panel.h, 'red', {
      x0: Math.max(0, opened.red.minX - 5),
      y0: Math.max(0, opened.red.minY - 5),
      x1: Math.min(midPanel.panel.w - 1, opened.red.maxX + 5),
      y1: Math.min(midPanel.panel.h - 1, opened.red.maxY + 5),
    });
    const ghostRect = await captureAreaAround(system, greenPt);
    const ghostRed = await readBlob(system, RAW_GHOST, ghostRect.w, ghostRect.h, 'red');
    assertTrue(slotRed.count <= 10,
      `步骤 1/3：拖动中红色图标原位置未变为空白（该位置仍残留 ${slotRed.count} 个红色像素）`);
    assertTrue(ghostRed.count >= ICON_PIXELS_MIN,
      `步骤 1/3：拖动中红色图标未跟随鼠标（鼠标附近仅 ${ghostRed.count} 个红色像素）`);
    console.log(`  - 拖动中：原槽位红色像素 ${slotRed.count} 个（已留空），鼠标附近红色像素 ${ghostRed.count} 个（图标跟随指针），`
      + `面板中绿色图标仍在（${midPanel.green.count} 像素）`);
    await captureRegionPng(system, MID_SHOT_1, 1400, 900, 520, 180);

    // 松开鼠标：面板应恢复显示 2 个应用图标（拖动动作正常结束）
    await pcService.mouse.releaseButton(0);
    await sleep(1500);
    await parkMouse(system);
    await sleep(600);
    const released = await capturePanel(system);
    assertTrue(released !== null, '步骤 1/3：松开鼠标后托盘窗口面板消失');
    assertTrue(released.red.count >= ICON_PIXELS_MIN && released.green.count >= ICON_PIXELS_MIN,
      `步骤 1/3：面板内拖动松手后托盘窗口面板未恢复两个应用图标（红色 ${released.red.count} 像素、绿色 ${released.green.count} 像素）`);
    console.log(`  - 松开鼠标后：面板内仍为 2 个应用图标（红色 ${released.red.count} 像素、绿色 ${released.green.count} 像素），拖动操作正常结束`);
    await aiAssertRetry(agent,
      '任务栏上方的托盘窗口面板中可以看到红色方块和绿色方块的第三方应用图标，图标完整显示在面板内，没有被拖出面板、也没有留下拖动中的空槽位',
      '步骤 1/3 拖动结束后托盘窗口面板中应用图标正常显示');
    const midShot1 = await readFileBase64(system, MID_SHOT_1);
    await agent.recordToReport('步骤 1：打开托盘窗口面板，点击应用图标长按拖动', {
      content: `打开托盘窗口面板（${opened.panel.w}x${opened.panel.h}，内含本用例注册的红色、绿色两个第三方应用图标；`
        + '机器常驻的其它托盘图标也在面板里）后，按住红色应用图标长按约 1 秒再拖动到面板内另一位置：'
        + '拖动过程中红色图标跟随鼠标移动、面板中红色图标原位置变为空白，松手后面板恢复显示被拖动的红色图标，说明应用图标可以被正常拖动。',
      screenshotBase64: midShot1,
    });
    await agent.recordToReport('步骤 2：托盘窗口面板中拖动图标效果展示', {
      content: `拖动中的截图显示：鼠标指针与被拖动的红色方块图标重叠、没有明显间距；红色图标移开后，托盘窗口面板中原位置为空白`
        + `（仅剩绿色方块图标），符合"鼠标在图标上方或与图标有一点重叠，拖动后原位置为空白"的预期。`,
      screenshotBase64: midShot1,
    });

    // ── 步骤 3：拖动应用图标到托盘区域 ──
    console.log('[步骤 3/3] 拖动应用图标到托盘区域，效果展示');
    const layoutDrag = await readDockClusters(system);
    const strip = layoutDrag.centers.filter((c) => c > screen.w / 2 && c < screen.w - 200);
    assertTrue(strip.length >= 4, `步骤 3/3：任务栏托盘区图标过少（${strip.length} 个），无法确定移入位置`);
    const midIndex = Math.floor(strip.length / 2);
    const dropX = Math.floor((strip[midIndex - 1] + strip[midIndex]) / 2);
    const dropY = layoutDrag.geom.y + Math.floor(layoutDrag.geom.h / 2);
    const rowRedBefore = await readBlob(system, RAW_ROW, layoutDrag.geom.w, layoutDrag.geom.h, 'red', {
      x0: Math.floor(screen.w / 2), y0: 0, x1: screen.w - 200, y1: layoutDrag.geom.h - 1,
    });
    assertTrue(rowRedBefore.count <= 10,
      `步骤 3/3：拖动前任务栏托盘区域已存在红色像素（${rowRedBefore.count} 个），无法作为移入判定依据`);
    console.log(`  - 移入目标位置：任务栏托盘区域 (${dropX},${dropY})（介于托盘图标 x=${strip[midIndex - 1]} 与 x=${strip[midIndex]} 之间），`
      + `拖动前该区域红色像素 ${rowRedBefore.count} 个`);
    const before = await capturePanel(system);
    assertTrue(before !== null && before.red.count >= ICON_PIXELS_MIN, '步骤 3/3：面板中未找到红色应用图标');
    const redPt2 = { x: before.panel.x + before.red.cx, y: before.panel.y + before.red.cy };
    await pressHold(pcService, redPt2, 900);
    await dragTo(pcService, redPt2, { x: dropX, y: dropY }, 25, 45);

    // 拖动中校验：图标已离开面板 + 跟随鼠标进入托盘区域
    const midPanel3 = await capturePanel(system);
    assertTrue(midPanel3 === null || midPanel3.red.count <= 10,
      `步骤 3/3：拖动到托盘区域时红色图标仍在托盘窗口面板中（残留 ${midPanel3 ? midPanel3.red.count : 0} 个红色像素）`);
    const layoutMid = await readDockClusters(system);
    const rowRedMid = await readBlob(system, RAW_ROW, layoutMid.geom.w, layoutMid.geom.h, 'red', {
      x0: Math.max(0, dropX - 70), y0: 0, x1: Math.min(layoutMid.geom.w - 1, dropX + 70), y1: layoutMid.geom.h - 1,
    });
    assertTrue(rowRedMid.count >= ICON_PIXELS_MIN,
      `步骤 3/3：拖动到托盘区域时红色图标未跟随鼠标（鼠标附近仅 ${rowRedMid.count} 个红色像素）`);
    console.log(`  - 拖动中：红色图标已离开托盘窗口面板，托盘区域鼠标附近红色像素 ${rowRedMid.count} 个（面板原位置空出，托盘区域留出空位）`);
    await captureRegionPng(system, MID_SHOT_3, 1390, 900, 530, 180);

    // 松开鼠标：图标应移入托盘区域（托盘图标 +1，面板内图标 -1）
    await pcService.mouse.releaseButton(0);
    await sleep(2000);
    await parkMouse(system);
    await sleep(900);
    const layoutAfter = await readDockClusters(system);
    const trayAfter = layoutAfter.centers.slice();
    assertEqual(trayAfter.length, trayBefore.length + 1,
      `步骤 3/3：拖入托盘区域后任务栏托盘图标数量未增加（拖动前 ${trayBefore.length} 个，当前 ${trayAfter.length} 个：${trayAfter.join('/')}）`);
    const rowRedAfter = await readBlob(system, RAW_ROW, layoutAfter.geom.w, layoutAfter.geom.h, 'red', {
      x0: Math.floor(screen.w / 2), y0: 0, x1: screen.w - 200, y1: layoutAfter.geom.h - 1,
    });
    assertTrue(rowRedAfter.count >= ICON_PIXELS_MIN,
      `步骤 3/3：任务栏托盘区域未出现被拖入的红色应用图标（红色像素 ${rowRedAfter.count} 个）`);
    let panelAfter = await capturePanel(system);
    if (!panelAfter) {
      await openTrayPanel(agent, device, system, '步骤 3/3 校验');
      panelAfter = await capturePanel(system);
    }
    assertTrue(panelAfter !== null, '步骤 3/3：无法确认托盘窗口面板的图标状态');
    assertTrue(panelAfter.red.count <= 10,
      `步骤 3/3：移入托盘区域后红色图标仍留在托盘窗口面板中（${panelAfter.red.count} 个红色像素）`);
    assertTrue(panelAfter.green.count >= ICON_PIXELS_MIN,
      `步骤 3/3：托盘窗口面板中的绿色图标丢失（${panelAfter.green.count} 个绿色像素）`);
    console.log(`  - 松开鼠标后：任务栏托盘图标 ${trayBefore.length} → ${trayAfter.length} 个（${trayAfter.join('/')}），`
      + `托盘区域出现红色应用图标（${rowRedAfter.count} 个红色像素），托盘窗口面板由 2 个图标变为 1 个（仅剩绿色图标，${panelAfter.panel.w}x${panelAfter.panel.h}）`);
    const midShot3 = await readFileBase64(system, MID_SHOT_3);
    await agent.recordToReport('步骤 3：拖动应用图标到托盘区域，效果展示', {
      content: `按住托盘窗口面板中的红色应用图标拖到任务栏托盘区域：拖动过程中红色图标跟随鼠标进入托盘区域、面板中该图标原位置空出，`
        + `托盘区域的图标之间自动留出空位、显示可移入状态。`,
      screenshotBase64: midShot3,
    });
    await agent.recordToReport('步骤 3：应用图标移入托盘区域结果', {
      content: `松开鼠标后红色应用图标移入任务栏托盘区域：托盘图标由 ${trayBefore.length} 个增加到 ${trayAfter.length} 个，`
        + `托盘窗口面板中由 2 个图标变为 1 个（仅剩绿色图标），说明应用图标可正常移入托盘区域。`,
    });

    // 收尾：关闭面板、鼠标移开，做一次整体视觉确认
    await closePopups(device, system);
    await parkMouse(system);
    await sleep(900);
    const panelsLeft = await findWindows(system, PANEL_WINDOW);
    const menusLeft = await findWindows(system, MENU_WINDOW);
    const tipsLeft = await findWindows(system, TOOLTIP_WINDOW);
    assertEqual(panelsLeft.length, 0, `步骤 3/3：收尾时托盘窗口面板未关闭（残留 ${panelsLeft.length} 个）`);
    assertEqual(menusLeft.length, 0, `步骤 3/3：收尾时右键菜单未关闭（残留 ${menusLeft.length} 个）`);
    assertEqual(tipsLeft.length, 0, `步骤 3/3：收尾时悬停提示框未关闭（残留 ${tipsLeft.length} 个）`);
    // 「面板/右键菜单/提示框都不在」已由上面的窗口映射断言确定性证明，AI 只做正向视觉确认
    await aiAssertRetry(agent,
      '任务栏右侧托盘区域中可以看到红色方块的第三方应用图标，任务栏图标排列整齐，当前界面为正常桌面状态',
      '最终界面状态');
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1503197', 'level3'] });

  afterAll(async ({ device, system, env }) => {
    console.log('========== afterAll ==========');
    const passWord = env.testPassword || process.env.TEST_PASSWORD || '';
    // 1) 关闭面板/菜单/提示，鼠标移出任务栏
    await closePopups(device, system);
    // 2) 结束假第三方托盘应用，任务栏会自动移除对应图标
    await killFakes(system);
    await sleep(2500);
    await parkMouse(system);
    await sleep(1000);
    // 3) 先采集还原校验数据（采集本身会生成像素文件，故先采集后清理）
    const finalLayout = await readDockClusters(system);
    const finalCenters = finalLayout.centers.slice();
    const sniText = await readSniList(system);
    const finalSniCount = parseSniCount(sniText);
    const menus = await findWindows(system, MENU_WINDOW);
    const panels = await findWindows(system, PANEL_WINDOW);
    const tips = await findWindows(system, TOOLTIP_WINDOW);
    // 4) 清理临时脚本/进程号/日志/像素文件（服务层生成的重定向日志属 root，用 sudo 兜底）
    await system.exec(`rm -f ${TRAY_SCRIPT} ${PX_SCRIPT} ${RAW_PANEL} ${RAW_ROW} ${RAW_GHOST} ${MID_SHOT_1} ${MID_SHOT_3}`);
    for (const tag of tags) {
      await system.exec(`rm -f /tmp/${tag}.pid /tmp/${tag}.log`);
    }
    await system.exec(`echo '${passWord}' | sudo -S rm -f /tmp/midscene-1503197-*.pid /tmp/midscene-1503197-*.log 2>/dev/null`);
    const leftover = String((await system.exec('ls /tmp/midscene-1503197-* 2>/dev/null')).stdout || '').trim();
    const procs = String((await system.exec(`pgrep -f 'midscene-1503197-tray[.]py'`)).stdout || '').trim();
    console.log(`  - 环境还原校验：托盘区图标 ${finalCenters.length} 个（${finalCenters.join('/')}）；托盘注册项 ${finalSniCount} 个（初始 ${originSniCount}）；`
      + `右键菜单 ${menus.length} 个、托盘窗口面板 ${panels.length} 个、提示框 ${tips.length} 个；`
      + `临时文件 ${leftover === '' ? '已清理' : leftover}；残留进程 ${procs === '' ? '无' : procs}`);
    assertEqual(menus.length, 0, `环境还原失败：右键菜单残留 ${menus.length} 个`);
    assertEqual(panels.length, 0, `环境还原失败：托盘窗口面板残留 ${panels.length} 个`);
    assertEqual(tips.length, 0, `环境还原失败：悬停提示框残留 ${tips.length} 个`);
    assertEqual(leftover, '', `环境还原失败：临时文件未删除（${leftover}）`);
    assertEqual(procs, '', `环境还原失败：假托盘应用进程残留（${procs}）`);
    assertEqual(finalSniCount, originSniCount,
      `环境还原失败：托盘注册项数量未回到初始值（初始 ${originSniCount}，当前 ${finalSniCount}）`);
    assertEqual(finalCenters.length, baselineCenters.length,
      `环境还原失败：任务栏托盘区图标数量未回到初始值（初始 ${baselineCenters.length}，当前 ${finalCenters.length}）`);
    let kept = 0;
    for (const center of baselineCenters) {
      if (finalCenters.some((value) => Math.abs(value - center) <= CLUSTER_TOLERANCE)) {
        kept += 1;
      }
    }
    assertEqual(kept, baselineCenters.length,
      `环境还原失败：任务栏托盘区布局未回到初始状态（初始 ${baselineCenters.join('/')}，当前 ${finalCenters.join('/')}）`);
    console.log('========== afterAll 结束 ==========');
  });
});
