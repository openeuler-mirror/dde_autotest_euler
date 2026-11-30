/**
 * 用例 PMSID: 1879263
 * 用例标题: 【搜索专项优化-v1.0】能搜索GBK编码格式的文件
 * 生成时间: 2026-11-06
 * 用例编写人: UT006487（王薇）
 */

const caseDir = process.env.TESTCASE_DIR;
const userName = process.env.TEST_USERNAME || 'uos';

const GBK_FILE_NAME = 'GBK编码格式.txt';
const DESKTOP_DIR = `/home/${userName}/Desktop`;
const GBK_FILE_PATH = `${DESKTOP_DIR}/${GBK_FILE_NAME}`;
// 用例关键词：附件内容（GBK 编码）中出现的词组，逐词内容检索
const SEARCH_KEY = '天ss123空s44下雨lllll 呼龍4s呼 123.456';
// 前置条件附件来源（PMS 用例 1879263 附件）
const RESOURCE_URL =
  'http://10.7.62.32/midscene-uos/midscene_dde_file_manager/resources/1879263/GBK%E7%BC%96%E7%A0%81%E6%A0%BC%E5%BC%8F.txt';

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const sh = async (system, cmd, timeout = 10000) => {
  const res = await system.exec(cmd, timeout);
  return `${(res && res.stdout) || ''}`.trim();
};
const waitUntil = async (fn, timeoutMs = 15000, intervalMs = 1000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      if (await fn()) return true;
    } catch (error) {
      // 轮询期忽略单次异常
    }
    await sleep(intervalMs);
  }
  return false;
};
const hasWin = async (system, pattern) => {
  const n = parseInt(await sh(system, `wmctrl -lx | grep -icE '${pattern}' || true`) || '0', 10) || 0;
  return n > 0;
};
// 搜索结果命中判定：有界轮询（每次 1 个 aiBoolean，命中即返回）
const waitSearchHit = async (agent, prompt, tries = 12, intervalMs = 5000) => {
  for (let i = 0; i < tries; i++) {
    await sleep(intervalMs);
    if (await agent.aiBoolean(prompt)) return true;
    console.log(`搜索结果第${i + 1}次检查未命中，${intervalMs / 1000}秒后重试...`);
  }
  return false;
};

describe('1879263-【搜索专项优化-v1.0】能搜索GBK编码格式的文件', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await closeFileManager(system);
    await clearEnvironment(system);

    // 前置条件1：下载 GBK 编码格式附件放到桌面上
    await system.exec(`rm -f "${GBK_FILE_PATH}"`, 10000);
    const dl = await system.exec(`curl -fsSL --max-time 120 -o "${GBK_FILE_PATH}" "${RESOURCE_URL}" && ls -l "${GBK_FILE_PATH}"`, 180000);
    console.log(`前置条件1 下载附件: ${(dl && dl.stdout || '').trim()} ${(dl && dl.stderr || '').trim()}`);
    const size = parseInt(await sh(system, `stat -c %s "${GBK_FILE_PATH}" 2>/dev/null || echo 0`), 10) || 0;
    console.log(`前置条件1 附件大小(byte)=${size}`);
    if (size < 1000) {
      throw new Error(`前置条件准备失败：桌面附件 ${GBK_FILE_NAME} 未下载成功（size=${size}）`);
    }
  });

  beforeEach(async ({ device, uos, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1879263-【搜索专项优化-v1.0】能搜索GBK编码格式的文件', async ({ device, agent, uos, system }) => {
    console.log('===== 前置条件2：更新全文检索索引（文管 设置-高级设置 关闭全文检索再打开）=====');

    await uos.openApp('文件管理器', { maximizeWindow: true });
    await agent.aiWaitFor('文件管理器界面已显示', { timeoutMs: 30000 });
    await agent.aiTap('文件管理器窗口右上角的三横线主菜单按钮（三条横线的菜单图标）', { deepThink: true });
    await agent.aiWaitFor('文件管理器弹出了下拉主菜单，能看到"设置"选项', { timeoutMs: 15000 });
    await agent.aiTap('主菜单中的"设置"选项');
    await agent.aiWaitFor('已打开文件管理器设置窗口，左侧分类中包含"高级设置"', { timeoutMs: 20000 });
    await agent.aiTap('设置窗口左侧的"高级设置"分类');
    await agent.aiWaitFor('高级设置页面已显示，搜索分类中能看到"全文搜索"选项', { timeoutMs: 15000 });

    const isOn = await agent.aiBoolean('搜索分类中"全文搜索"选项左侧的复选框为勾选状态');
    if (isOn) {
      await agent.aiTap('搜索分类中"全文搜索"选项左侧的复选框');
      await agent.aiWaitFor('搜索分类中"全文搜索"选项左侧的复选框已变为未勾选状态', { timeoutMs: 20000 });
    }
    await agent.aiTap('搜索分类中"全文搜索"选项左侧的复选框');
    await agent.aiWaitFor('搜索分类中"全文搜索"选项已勾选，且其下方的提示已显示"索引更新完成"', { timeoutMs: 900000 });
    console.log('前置条件2：全文检索索引更新完成');
    await device.pressKey('Alt+F4');
    await agent.aiWaitFor('文管主窗口已重新可见', { timeoutMs: 20000 });

    console.log('===== 步骤1：文管进入主目录，搜索栏输入关键词 =====');
    await agent.aiTap('文件管理器左侧栏的"主目录"');
    await agent.aiWaitFor('文件管理器已进入主目录', { timeoutMs: 20000 });
    await agent.aiTap('文件管理器右上角带有放大镜图标的搜索输入框');
    await device.pressKey('ctrl+a');
    await device.typeText(SEARCH_KEY);
    await device.pressKey('Enter');

    console.log('预期1：能够搜索出附件 GBK编码格式.txt');
    const fmHit = await waitSearchHit(agent, `搜索结果列表中存在文件名为"${GBK_FILE_NAME}"的文件`, 18, 5000);
    if (!fmHit) {
      await agent.logScreenshot('1879263-文管搜索未命中');
      throw new Error(`断言失败：文管主目录搜索关键词后未搜索出附件 ${GBK_FILE_NAME}`);
    }
    await agent.aiAssert(`搜索结果列表中搜索出附件"${GBK_FILE_NAME}"，文件存在且显示正常`);
    console.log('断言1：文管内容搜索命中 GBK 附件');

    console.log('===== 步骤1-2：双击搜索结果，附件能够正常访问 =====');
    await agent.aiDoubleClick(`搜索结果列表中的"${GBK_FILE_NAME}"文件`);
    if (!(await waitUntil(() => hasWin(system, 'editor'), 30000, 1000))) {
      await agent.aiWaitFor('文本编辑器窗口已打开并显示文档内容', { timeoutMs: 40000, checkIntervalMs: 2000 });
    }
    await agent.aiAssert('文本编辑器窗口已打开，内容区显示了文档内容（非空白）');
    console.log('断言1-2：双击文管搜索结果附件可正常打开');
    await device.pressKey('Alt+F4');
    await sleep(1500);
    await system.exec('killall -15 deepin-editor 2>/dev/null || true', 5000);

    console.log('===== 步骤2：点击任务栏上的全局搜索，输入关键词 =====');
    const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await closeFileManager(system);
    await uos.showDesktop();

    let grandSearchOpened = false;
    try {
      await agent.aiTap('任务栏（底部 dock）上的全局搜索图标（放大镜图标，紧挨启动器图标）', { deepThink: true });
      grandSearchOpened = await waitUntil(async () => (await agent.aiBoolean('全局搜索窗口已打开，能看到搜索输入框')) === true, 10000, 1000);
    } catch (error) {
      console.log(`点击任务栏全局搜索图标失败: ${String(error).substring(0, 160)}`);
    }
    if (!grandSearchOpened) {
      console.log('回落：使用 Shift+Space 快捷键打开全局搜索');
      await device.pressKey('Shift', 'Space');
      await agent.aiWaitFor('全局搜索窗口已打开，能看到搜索输入框', { timeoutMs: 20000 });
    }

    await device.pressKey('ctrl+a');
    await device.pressKey('Backspace');
    await device.typeText(SEARCH_KEY);

    console.log('预期2：全局搜索能够搜索出附件 GBK编码格式.txt');
    const gsHit = await waitSearchHit(agent, `全局搜索结果中存在文件"${GBK_FILE_NAME}"`, 18, 5000);
    if (!gsHit) {
      await agent.logScreenshot('1879263-全局搜索未命中');
      throw new Error(`断言失败：全局搜索关键词后未搜索出附件 ${GBK_FILE_NAME}`);
    }
    await agent.aiAssert(`全局搜索结果中搜索出附件"${GBK_FILE_NAME}"，文件存在且显示正常`);
    console.log('断言2：全局搜索命中 GBK 附件');

    console.log('===== 步骤2-2：双击全局搜索结果，附件能够正常访问 =====');
    await agent.aiDoubleClick(`全局搜索结果中的"${GBK_FILE_NAME}"文件`);
    if (!(await waitUntil(() => hasWin(system, 'editor'), 30000, 1000))) {
      await agent.aiWaitFor('文本编辑器窗口已打开并显示文档内容', { timeoutMs: 40000, checkIntervalMs: 2000 });
    }
    await agent.aiAssert('文本编辑器窗口已打开，内容区显示了文档内容（非空白）');
    console.log('断言2-2：双击全局搜索结果附件可正常打开');
    await device.pressKey('Alt+F4');
    await sleep(1500);
    console.log('===== 测试全部通过 =====');
  }, { timeout: 1200000, tags: ['1879263', 'level3', 'search_optimization', 'wangwei'] });

  afterEach(async ({ device, system }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await system.exec('killall -15 deepin-editor 2>/dev/null || true', 5000);
    await system.exec('killall -15 dde-file-manager 2>/dev/null || true', 5000);
    await device.pressKey('Escape');
  });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('4. afterAll: 清理测试套件');
    const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await system.exec('killall -15 deepin-editor 2>/dev/null || true', 5000);
    await system.exec(`rm -f "${GBK_FILE_PATH}"`, 10000);
    await closeFileManager(system);
    await clearEnvironment(system);
    await device.pressKey('Escape');
    await uos.showDesktop();
  });
});
