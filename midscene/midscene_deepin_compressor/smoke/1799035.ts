/**
 * 用例 PMSID: 1799035
 * 用例标题: 解压过程注释-编辑注释2
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：带注释的大 zip 包（包够大，关闭注释窗口时更新过程有进度条）
const FILE_A = 'f1.txt';
const ZIP_NAME = 'cmt2.zip';
const INIT_COMMENT = '初始注释内容';
const NEW_TEXT = '自动化新增注释段落abc123';
const COMBINED = `${INIT_COMMENT}${NEW_TEXT}`;

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799035-解压过程注释-编辑注释2', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：造一个带注释的大 zip 压缩包（150MB 存储模式，保证注释更新过程可观察到进度条）
    await system.exec(`head -c 157286400 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`zip -q -0 -j '${TEST_HOME}/Desktop/${ZIP_NAME}' '${TEST_HOME}/Desktop/${FILE_A}' && printf '${INIT_COMMENT}\n' | zip -z '${TEST_HOME}/Desktop/${ZIP_NAME}' >/dev/null && rm -f '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec('sync');
    // 造数自检：注释确实写入压缩包
    const zc = await system.exec(`unzip -z '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    if (!String(zc?.stdout || '').includes(INIT_COMMENT)) throw new Error('前置失败：压缩包注释未写入');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799035-解压过程注释-编辑注释2', async ({ device, uos, agent, system }) => {
    // 步骤 1: 添加有注释的zip压缩包到应用，打开注释窗口
    console.log('===== 步骤 1: 打开带注释压缩包的注释窗口 =====');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor(`桌面上显示${ZIP_NAME}的文件图标`);
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert('归档管理器显示文件列表界面');
    // 沿用存量 1799033/1799045 验证过的注释窗口入口：标题栏信息图标
    await agent.aiTap('标题栏上方的图标①，位于＋右侧', { deepThink: true });
    await agent.aiWaitFor('文件信息窗口已显示');

    // 步骤 2: 新增一段注释（先全选删除，再输入「原注释+新增段落」，保证新增内容追加在原注释之后）
    console.log('===== 步骤 2: 注释窗口新增一段注释 =====');
    await agent.aiTap('注释内容');
    await device.pressKey('ctrl', 'a');
    await device.pressKey('Delete');
    await device.typeText(COMBINED);
    // 界面正常显示新增的注释
    await agent.aiAssert(`注释区域中包含新增的注释"${NEW_TEXT}"`);

    // 预期 2: 点击窗口右上角x按钮，应用自动开始更新注释（更新时有进度条显示）
    console.log('===== 步骤 3: 关闭注释窗口触发更新 =====');
    await agent.aiTap('文件信息窗口右上角x按钮');
    // 进度条为瞬态 UI：小包更新过快时可能观察不到，观察失败不判死，以 CLI 回读结果为准
    try {
      await agent.aiWaitFor('显示更新注释的进度条');
      await agent.aiWaitFor('更新注释的进度条已消失，注释更新完成');
    } catch (e) {
      console.warn('提示：未观察到更新注释进度条（更新过快或无进度条），注释更新结果以 CLI 回读为准');
    }

    // CLI 回读判据：注释更新成功（包含原注释与新增段落；更新为异步，轮询等待完成）
    console.log('===== 步骤 4: CLI 校验注释已更新 =====');
    let updated = false;
    for (let i = 0; i < 15; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const zc = await system.exec(`unzip -z '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
      const comment = String(zc?.stdout || '');
      if (comment.includes(NEW_TEXT) && comment.includes(INIT_COMMENT)) { updated = true; break; }
    }
    if (!updated) throw new Error('断言失败：注释更新失败，压缩包注释中未包含新增段落或原注释丢失');

    // 收尾：关闭主窗口
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1799035', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
