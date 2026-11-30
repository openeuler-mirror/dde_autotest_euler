/**
 * 用例 PMSID: 1481437
 * 用例标题: 长文件名功能 - 搜索
 * 生成时间: 2026-11-11 17:00:00
 * 用例编写人: UT005160(蓝雁玲)
 */

const caseDir = process.env.TESTCASE_DIR;
const userName = process.env.TEST_USERNAME;
const usbFlash = process.env.USB_FLASH || 'uos';

// 定义长文件名（89个中文字符）
const longFileName = '我是长文件名测试@工程师今天下雨了吗不清楚我只关心测试我是长文件名测试@工程师今天下雨了吗不清楚我只关心测试我是长文件名测试@工程师今天下雨了吗不清楚我只关心测试我是长文件名好吧blue';

// 定义各类型测试文件/文件夹名称（同一长文件名基名 + 不同后缀）
const testFiles = {
  folder: longFileName,
  deb: `${longFileName}.deb`,
  sh: `${longFileName}.sh`
};

describe('1481437-长文件名功能 - 搜索', () => {
  beforeAll(async ({ device, agent, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件，开启长文件名功能并创建测试文件');
    await uos.showDesktop();

    // 前置条件1：开启长文件名功能（启用 dlnfs 支持）
    console.log('===== 启用 ulnfs 支持 =====');
    const { enableDlnfsLongFileName } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await enableDlnfsLongFileName(device, agent, system);

  });

  beforeEach(async ({ device, agent, system, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 清理环境
    const { clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await clearEnvironment(system);
    // 回到桌面
    await uos.showDesktop();
  });

  test('1481437-长文件名功能 - 搜索', async ({ device, system, agent, uos }) => {
    // 前置条件2：在文档目录、U盘内部、桌面新增相同名称（89个中文字符）的文件夹、deb、sh
    console.log('===== 创建文档目录、桌面测试文件 =====');
    // 文档目录
    await system.exec(`mkdir -p "/home/${userName}/Documents/${testFiles.folder}"`);
    await system.exec(`touch "/home/${userName}/Documents/${testFiles.deb}"`);
    await system.exec(`touch "/home/${userName}/Documents/${testFiles.sh}"`);
    // 桌面
    await system.exec(`mkdir -p "/home/${userName}/Desktop/${testFiles.folder}"`);
    await system.exec(`touch "/home/${userName}/Desktop/${testFiles.deb}"`);
    await system.exec(`touch "/home/${userName}/Desktop/${testFiles.sh}"`);

    // U盘内部：查找已挂载的 U 盘挂载点，并创建同名文件/文件夹
    console.log('===== 查找 U 盘挂载点并创建测试文件 =====');
    const udiskMountTpm = await system.exec(`df -h | grep ${usbFlash} | awk '{print $6}'`);
    const udiskMount = udiskMountTpm.stdout.trim();
    console.log(`U盘挂载点: ${udiskMount}`);
    await system.exec(`mkdir -p "${udiskMount}/${testFiles.folder}"`);
    await system.exec(`touch "${udiskMount}/${testFiles.deb}"`);
    await system.exec(`touch "${udiskMount}/${testFiles.sh}"`);

    // 等待文件创建完成
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 步骤1：打开文管，搜索栏输入长文件名进行搜索
    console.log('===== 步骤1：打开文管并在搜索栏输入长文件名 =====');
    await uos.openApp("文件管理器", 3000, 20000, true);

    // 点击搜索按钮/搜索栏
    await agent.aiTap("文件管理器右上角的搜索按钮");
    // 输入长文件名进行搜索（搜索关键词使用 longFileName）
    await device.typeText(longFileName);
    await device.pressKey('Enter');
    // 等待搜索结果返回
    await new Promise(resolve => setTimeout(resolve, 10000));
    await agent.aiDoubleClick("搜索结果页面标题栏中路径左侧的分割线'|'", { deepThink: true });

    // 预期结果1：搜索出前置条件创建的所有测试素材
    console.log('===== 预期结果1：验证搜索结果包含所有测试素材 =====');

    await agent.aiAssert(`搜索结果中出现3个名称为${longFileName}的文件夹（桌面、文档目录、${udiskMount}路径下）`);
    await agent.aiAssert(`搜索结果中出现3个名称为${longFileName}的deb包（桌面、文档目录、${udiskMount}路径下）`);
    await agent.aiAssert(`搜索结果中出现3个名称为${longFileName}的sh脚本（桌面、文档目录、${udiskMount}路径下）`);

  }, { timeout: 1800000, tags: ['1481437', 'level3', 'top_area', 'search', 'DITT','lanyanling'] });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 清理进程');

  });

  afterAll(async ({ device, system, agent, userName: afterUserName }) => {
    console.log('5. afterAll: 清理测试文件并恢复长文件名配置');
    // 删除桌面、文档目录测试文件
    await system.exec(`rm -rf "/home/${userName}/Desktop/${testFiles.folder}" "/home/${userName}/Desktop/${testFiles.deb}" "/home/${userName}/Desktop/${testFiles.sh}"`);
    await system.exec(`rm -rf "/home/${userName}/Documents/${testFiles.folder}" "/home/${userName}/Documents/${testFiles.deb}" "/home/${userName}/Documents/${testFiles.sh}"`);
    // 删除 U 盘内部测试文件

    const udiskMountTpm = await system.exec(`df -h | grep ${usbFlash} | awk '{print $6}'`);
    const udiskMount = udiskMountTpm.stdout.trim();
    await system.exec(`rm -rf "${udiskMount}/${testFiles.folder}"`);
    await system.exec(`rm -rf "${udiskMount}/${testFiles.deb}"`);
    await system.exec(`rm -rf "${udiskMount}/${testFiles.sh}"`);

    await system.exec("kill -TERM $(pidof dde-file-manager)");
  });
});