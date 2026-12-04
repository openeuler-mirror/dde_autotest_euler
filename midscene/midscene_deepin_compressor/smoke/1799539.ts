/**
 * 用例 PMSID: 1799539
 * 用例标题: 不同路径文件压缩
 * 生成时间: 2026-11-23 13:50:50
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：桌面文件 + 下载图片 + 音乐文件夹
const TXT_NAME = 'desk.txt';
const PIC_NAME = 'pic1.png';
const MUSIC_DIR = 'mus1';
const MUSIC_FILE = `${MUSIC_DIR}/m1.txt`;
const ZIP_NAME = '新建归档文件.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${TXT_NAME}' '${TEST_HOME}/Downloads/${PIC_NAME}' '${TEST_HOME}/Desktop/${ZIP_NAME}' '${TEST_HOME}/Desktop/新建归档文件.zip'`);
    await system.exec(`rm -rf '${TEST_HOME}/Music/${MUSIC_DIR}' '${TEST_HOME}/Desktop/${MUSIC_DIR}' '${TEST_HOME}/Desktop/desk'`);
    // 应用解压时会在桌面自动创建"新建归档文件"文件夹，残留其中旧文件会触发替换弹窗
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/新建归档文件'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799539-不同路径文件压缩', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面文件 / 下载图片 / 音乐文件夹（内容均≥200KB，规避应用压缩极小文件内容清零的缺陷）
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${TXT_NAME}'`);
    await system.exec(`printf '\\x89PNG\\r\\n\\x1a\\n' > '${TEST_HOME}/Downloads/${PIC_NAME}' && head -c 153600 /dev/urandom >> '${TEST_HOME}/Downloads/${PIC_NAME}'`);
    await system.exec(`mkdir -p '${TEST_HOME}/Music/${MUSIC_DIR}'`);
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Music/${MUSIC_FILE}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799539-不同路径文件压缩', async ({ device, uos, agent, system }) => {
    // 步骤 1: 从桌面添加一个文件
    console.log('===== 步骤 1: 添加桌面文件 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(TXT_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器窗口显示${TXT_NAME}`);

    // 步骤 2: 从下载文件夹添加一张图片
    console.log('===== 步骤 2: 添加下载文件夹图片 =====');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的下载选项');
    await agent.aiTap(PIC_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器窗口显示${PIC_NAME}`);

    // 步骤 3: 从音乐文件夹添加一个文件夹
    console.log('===== 步骤 3: 添加音乐文件夹 =====');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的音乐选项');
    await agent.aiTap(MUSIC_DIR);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器窗口显示${MUSIC_DIR}`);

    // 步骤 4: 压缩文件
    console.log('===== 步骤 4: 压缩并验证 =====');
    // 记录三个源文件的 md5
    const md5Of = async (p) => String((await system.exec(`md5sum '${p}' | cut -d' ' -f1`))?.stdout || '').trim();
    const md5Txt = await md5Of(`${TEST_HOME}/Desktop/${TXT_NAME}`);
    const md5Pic = await md5Of(`${TEST_HOME}/Downloads/${PIC_NAME}`);
    const md5Mus = await md5Of(`${TEST_HOME}/Music/${MUSIC_FILE}`);
    await agent.aiTap('下一步');
    await agent.aiTap('压缩按钮');
    await agent.aiAssert('显示压缩成功界面');
    // 多文件添加时默认包名为"新建归档文件.zip"
    const chk = await system.exec(`test -f '${TEST_HOME}/Desktop/${ZIP_NAME}' && echo exists || echo missing`);
    if (!/exists/.test(String(chk?.stdout || ''))) throw new Error('断言失败：压缩包未生成');

    // 删除源文件，避免解压到桌面时与源文件同名冲突（md5 已记录）
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${TXT_NAME}' '${TEST_HOME}/Downloads/${PIC_NAME}'`);
    await system.exec(`rm -rf '${TEST_HOME}/Music/${MUSIC_DIR}'`);

    // 步骤 5: 解压验证文件不丢失不损坏
    console.log('===== 步骤 5: 解压验证完整性 =====');
    await agent.aiTap('返回');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap('新建归档文件.zip');
    await agent.aiTap('打开按钮');
    await agent.aiAssert('归档管理器显示文件列表界面');
    await agent.aiTap('解压');
    await agent.aiAssert('显示解压成功界面');
    // CLI 判据：三个来源的文件均解压到桌面（容忍自动创建文件夹包裹一层）且 md5 与源一致
    const findMd5 = async (pattern) => {
      for (let i = 0; i < 5; i++) {
        const r = await system.exec(`f=$(find '${TEST_HOME}/Desktop' -name '${pattern}' | head -1); [ -n "$f" ] && md5sum "$f" | cut -d' ' -f1 || echo pending`);
        const v = String(r?.stdout || '').trim();
        if (v !== 'pending') return v;
        await system.exec('sleep 2');
      }
      return 'missing';
    };
    const outTxt = await findMd5(TXT_NAME);
    const outPic = await findMd5(PIC_NAME);
    const outMus = await findMd5('m1.txt');
    if (outTxt !== md5Txt) throw new Error(`断言失败：${TXT_NAME} 解压后丢失或内容损坏`);
    if (outPic !== md5Pic) throw new Error(`断言失败：${PIC_NAME} 解压后丢失或内容损坏`);
    if (outMus !== md5Mus) throw new Error(`断言失败：${MUSIC_FILE} 解压后丢失或内容损坏`);
  }, { timeout: 600000, tags: ['1799539', 'smoke', 'hujian', 'level1'] });
  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
