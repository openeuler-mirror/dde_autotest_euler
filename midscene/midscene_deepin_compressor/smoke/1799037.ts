/**
 * 用例 PMSID: 1799037
 * 用例标题: 解压过程注释-编辑注释3
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：
// 带注释的大 zip 包（初始注释 9900 字符，包 150MB 保证更新过程有进度条可观察）
const FILE_A = 'f1.txt';
const ZIP_NAME = 'cmt3.zip';
const INIT_LEN = 9900;          // 初始注释长度（x 字符）
const INPUT_TEXT = 'x'.repeat(150); // 追加输入 150 字符，总长超 10000 触发上限

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${ZIP_NAME}' /tmp/cmtchk.txt`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799037-解压过程注释-编辑注释3', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：造一个带 9900 字符注释的 150MB 存储模式 zip 包
    await system.exec(`head -c 157286400 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`zip -q -0 -j '${TEST_HOME}/Desktop/${ZIP_NAME}' '${TEST_HOME}/Desktop/${FILE_A}' && rm -f '${TEST_HOME}/Desktop/${FILE_A}'`);
    // 用 python zipfile 精确写入注释（实测 zip -z 会多写入 76 字节，长度不可控）
    await system.exec(`python3 -c "import zipfile; z=zipfile.ZipFile('${TEST_HOME}/Desktop/${ZIP_NAME}','a'); z.comment=b'x'*${INIT_LEN}; z.close()"`);
    await system.exec('sync');
    // 造数自检：用 python zipfile 精确读取注释长度（unzip -z 输出带表头且折行，不可用于计长）
    const zc = await system.exec(`python3 -c "import zipfile; print(len(zipfile.ZipFile('${TEST_HOME}/Desktop/${ZIP_NAME}').comment))"`);
    const len = parseInt(String(zc?.stdout || '0').trim(), 10);
    if (len !== INIT_LEN) throw new Error(`前置失败：初始注释长度异常(${len})`);
    console.log(`初始注释长度=${len}`);
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799037-解压过程注释-编辑注释3', async ({ device, uos, agent, system }) => {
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

    // 步骤 2: 新增 10000 字符以上的注释（初始 9900 + 追加 150 = 10050，触发 10000 上限）
    console.log('===== 步骤 2: 注释窗口追加输入超限字符 =====');
    await agent.aiTap('注释内容');
    await device.typeText(INPUT_TEXT);
    // 注释内容本身即为 x 字符（初始 9900 个 x + 追加 150 个 x），显示重复 x 字符属正常
    await agent.aiAssert('注释内容区域显示了由x字符组成的内容，且无报错弹窗');

    // 预期 2: 注释窗最大支持 10000 字符，超过后不再新增字符；
    // 点击窗口右上角x按钮，应用自动开始更新注释（更新时有进度条显示）
    console.log('===== 步骤 3: 关闭注释窗口触发更新 =====');
    await agent.aiTap('文件信息窗口右上角x按钮');
    // 进度条为瞬态 UI：观察失败不判死，注释上限以 CLI 回读长度为准
    try {
      await agent.aiWaitFor('显示更新注释的进度条');
      await agent.aiWaitFor('更新注释的进度条已消失，注释更新完成');
    } catch (e) {
      console.warn('提示：未观察到更新注释进度条（更新过快或无进度条），注释上限以 CLI 回读长度为准');
    }

    // CLI 回读判据：注释总长度被截断在 10000（python zipfile 为唯一可信口径，
    // unzip -z 输出长度非线性不可用于计长；更新为异步，轮询等待完成）
    console.log('===== 步骤 4: CLI 校验注释上限 =====');
    let len = 0;
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      await system.exec(`python3 -c "import zipfile; print(len(zipfile.ZipFile('${TEST_HOME}/Desktop/${ZIP_NAME}').comment))" > /tmp/cmtchk.txt 2>/dev/null || true`);
      const cnt = await system.exec(`cat /tmp/cmtchk.txt`);
      len = parseInt(String(cnt?.stdout || '').trim(), 10) || 0;
      if (len === 10000) break;
    }
    if (len !== 10000) throw new Error(`断言失败：注释未按 10000 字符上限截断（实际 ${len}，若未截断应约 10050）`);

    // 收尾：关闭主窗口
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 900000, tags: ['1799037', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
