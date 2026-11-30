/**
 * 用例 PMSID: 1936359
 * 用例标题: 【文件列表支持分组】按照大小进行分组
 * 生成时间: 2026-07-29
 * 用例编写人: UT006252（杨通）
 */

const caseDir = process.env.TESTCASE_DIR;
const musicDir = '$HOME/Music';

describe('1936359-【文件列表支持分组】按照大小进行分组', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 前置条件 - 生成素材');

    const { clearEnvironment, closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);

    // 关闭文管并清理环境
    await closeFileManager(system);
    await clearEnvironment(system);

    // 打开文件管理器并全屏
    console.log('准备步骤: 打开文件管理器并全屏');
    await uos.openApp('文件管理器', 3000, 20000, true);
    await agent.aiWaitFor('文件管理器界面已显示');

    // 导航到音乐目录
    console.log('准备步骤: 导航到音乐目录');
    await agent.aiTap('文件管理器左侧栏的音乐目录');
    await agent.aiWaitFor('音乐目录已打开', { timeout: 5000 });

    // 切换为树状视图
    console.log('准备步骤: 切换为树状视图');
    await agent.aiRightClick('文件管理器内容区域空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('显示方式');
    await agent.aiWaitFor('显示方式子菜单已显示');
    await agent.aiTap('树形视图');

    // 创建测试文件，覆盖各种大小分组
    console.log('创建测试文件，覆盖各种大小分组');

    // 未知分组：目录（文件夹）
    console.log('创建未知分组测试文件: 目录');
    await system.exec(`mkdir -p ${musicDir}/1936359_测试目录`, 500);
    await system.exec(`mkdir -p ${musicDir}/1936359_子目录`, 500);

    // 空分组：0kb文件
    console.log('创建空分组测试文件: 0kb');
    await system.exec(`printf '' > ${musicDir}/1936359_0kb文档.txt`, 500);
    // 设置不同mtime用于步骤3排序验证
    await system.exec(`touch -t 202607010000 ${musicDir}/1936359_0kb文档.txt`, 500);
    await system.exec(`printf '' > ${musicDir}/1936359_0kb文档2.txt`, 500);
    await system.exec(`touch -t 202607020000 ${musicDir}/1936359_0kb文档2.txt`, 500);

    // 极小分组：0-16kb（含16kb）
    console.log('创建极小分组测试文件: 0-16kb');
    await system.exec(`head -c 8192 /dev/zero > ${musicDir}/1936359_0-16kb文件.tar.gz`, 500);
    await system.exec(`touch -t 202607030000 ${musicDir}/1936359_0-16kb文件.tar.gz`, 500);
    await system.exec(`head -c 4096 /dev/zero > ${musicDir}/1936359_0-16kb文件2.tar.gz`, 500);
    await system.exec(`touch -t 202607040000 ${musicDir}/1936359_0-16kb文件2.tar.gz`, 500);

    // 小分组：16kb-1MB（含1MB）
    console.log('创建小分组测试文件: 16kb-1MB');
    await system.exec(`head -c 819200 /dev/zero > ${musicDir}/1936359_16kb-1MB文件.tar.gz`, 500);
    await system.exec(`touch -t 202607050000 ${musicDir}/1936359_16kb-1MB文件.tar.gz`, 500);
    await system.exec(`head -c 524288 /dev/zero > ${musicDir}/1936359_16kb-1MB文件2.tar.gz`, 500);
    await system.exec(`touch -t 202607060000 ${musicDir}/1936359_16kb-1MB文件2.tar.gz`, 500);

    // 中等分组：1-128MB（含128MB）
    console.log('创建中等分组测试文件: 1-128MB');
    await system.exec(`head -c 67108864 /dev/zero > ${musicDir}/1936359_1-128MB文件.tar.gz`, 500);
    await system.exec(`touch -t 202607070000 ${musicDir}/1936359_1-128MB文件.tar.gz`, 500);
    await system.exec(`head -c 16777216 /dev/zero > ${musicDir}/1936359_1-128MB文件2.tar.gz`, 500);
    await system.exec(`touch -t 202607080000 ${musicDir}/1936359_1-128MB文件2.tar.gz`, 500);

    // 大分组：128MB-1GB（含1GB）
    console.log('创建大分组测试文件: 128MB-1GB');
    await system.exec(`truncate -s 512M ${musicDir}/1936359_128MB-1GB文件.tar.gz`, 500);
    await system.exec(`touch -t 202607090000 ${musicDir}/1936359_128MB-1GB文件.tar.gz`, 500);

    // 巨大分组：1-4GB（含4GB）
    console.log('创建巨大分组测试文件: 1-4GB');
    await system.exec(`truncate -s 2G ${musicDir}/1936359_1-4GB文件.tar.gz`, 500);
    await system.exec(`touch -t 202607100000 ${musicDir}/1936359_1-4GB文件.tar.gz`, 500);

    // 超大分组：>4GB
    console.log('创建超大分组测试文件: >4GB');
    await system.exec(`truncate -s 5G ${musicDir}/1936359_大于4GB文件.tar.gz`, 500);
    await system.exec(`touch -t 202607110000 ${musicDir}/1936359_大于4GB文件.tar.gz`, 500);

    // 设置分组方式为大小（右键菜单 → 分组方式 → 大小）
    console.log('准备步骤: 设置分组方式为大小');
    await agent.aiRightClick('文件管理器内容区域空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('分组方式');
    await agent.aiWaitFor('分组方式子菜单已显示');
    await agent.aiTap('大小');
    await agent.aiWaitFor('文件已按大小分组显示', { timeout: 10000, checkIntervalMs: 2000 });
  });

  test('1936359-【文件列表支持分组】按照大小进行分组', async ({ device, agent, uos, system }) => {
    // ============================================================
    // 步骤1：检查是否分为8类分组
    // ============================================================
    console.log('===== 步骤1：检查8类分组标题 =====');
    console.log('预期1：分为8类分组：未知、空、极小、小、中等、大、巨大、超大');

    // 前5个分组在可见区域
    await agent.aiAssert('音乐目录中显示未知分组标题');
    await agent.aiAssert('音乐目录中显示空分组标题');
    await agent.aiAssert('音乐目录中显示极小分组标题');
    await agent.aiAssert('音乐目录中显示小分组标题');
    await agent.aiAssert('音乐目录中显示中等分组标题');

    //查看后3个分组
    await agent.aiAssert('音乐目录中显示大分组标题');
    await agent.aiAssert('音乐目录中显示巨大分组标题');
    await agent.aiAssert('音乐目录中显示超大分组标题');
    console.log('步骤1验证通过：8类分组标题显示正确');

    // ============================================================
    // 步骤2：依次检查每个分组，分组内的所有文件是否正确分组
    // ============================================================
    console.log('===== 步骤2：检查每个分组内文件是否正确分组 =====');

    // 未知分组：文件夹类没有文件大小显示"未知"
    console.log('验证未知分组 - 1936359_测试目录(文件夹)');
    await agent.aiAssert('1936359_测试目录显示在未知分组中');
    await agent.aiAssert('1936359_子目录显示在未知分组中');

    // 空分组（0kb）：文件大小为0kb
    console.log('验证空分组 - 1936359_0kb文档.txt(0kb)');
    await agent.aiAssert('1936359_0kb文档.txt文件显示在空分组中');
    await agent.aiAssert('1936359_0kb文档2.txt文件显示在空分组中');

    // 极小分组（0-16kb）：文件大小为0-16kb（含16kb）
    console.log('验证极小分组 - 1936359_0-16kb文件.tar.gz(8KB)');
    await agent.aiAssert('1936359_0-16kb文件.tar.gz文件显示在极小分组中');
    await agent.aiAssert('1936359_0-16kb文件2.tar.gz文件显示在极小分组中');

    // 小分组（16kb-1MB）：文件大小为16kb-1MB（含1MB）
    console.log('验证小分组 - 1936359_16kb-1MB文件.tar.gz(800KB)');
    await agent.aiAssert('1936359_16kb-1MB文件.tar.gz文件显示在小分组中');
    await agent.aiAssert('1936359_16kb-1MB文件2.tar.gz文件显示在小分组中');

    // 中等分组（1-128MB）：文件大小为1-128MB（含128MB）
    console.log('验证中等分组 - 1936359_1-128MB文件.tar.gz(64MB)');
    await agent.aiAssert('1936359_1-128MB文件.tar.gz文件显示在中等分组中');
    await agent.aiAssert('1936359_1-128MB文件2.tar.gz文件显示在中等分组中');

    // 大分组（128MB-1GB）：文件大小为128MB-1GB（含1GB），需要滚动
    console.log('验证大分组 - 1936359_128MB-1GB文件.tar.gz(512MB)');
    await agent.aiAssert('1936359_128MB-1GB文件.tar.gz文件显示在大分组中');

    // 巨大分组（1-4GB）：文件大小为1-4GB（含4GB），需要滚动
    console.log('验证巨大分组 - 1936359_1-4GB文件.tar.gz(2GB)');
    await agent.aiAssert('1936359_1-4GB文件.tar.gz文件显示在巨大分组中');

    // 超大分组（>4GB）：文件大小为>4GB，需要滚动
    console.log('验证超大分组 - 1936359_大于4GB文件.tar.gz(5GB)');
    await agent.aiAssert('1936359_大于4GB文件.tar.gz文件显示在超大分组中');

    console.log('步骤2验证通过：每个分组内的文件正确分组');

    // ============================================================
    // 步骤3：排序方式选择"修改时间"，检查每个分组内的文件是否按修改时间排序
    // ============================================================
    console.log('===== 步骤3：设置排序方式为修改时间，检查文件排序 =====');

    // 先滚动回顶部，确保前5个分组可见
    await new Promise(r => setTimeout(r, 1000));

    // 右键 → 排序方式 → 修改时间
    await agent.aiRightClick('文件管理器内容区域空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('排序方式');
    await agent.aiWaitFor('排序方式子菜单已显示');
    await agent.aiTap('修改时间');
    await agent.aiWaitFor('文件已按修改时间排序', { timeout: 10000, checkIntervalMs: 2000 });

    console.log('预期3：每个分组内的文件按照修改时间正确排序');
    await agent.aiAssert('空分组内文件按修改时间排序');
    await agent.aiAssert('极小分组内文件按修改时间排序');
    await agent.aiAssert('小分组内文件按修改时间排序');
    await agent.aiAssert('中等分组内文件按修改时间排序');


    console.log('步骤3验证通过：每个分组内的文件按照修改时间正确排序');
    console.log('===== 测试全部通过 =====');
  }, { timeout: 800000, tags: ['1936359', 'level2', 'smoke', 'DITT', 'yangtong', '2500u1'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('5. afterAll: 清理测试套件');

    const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);

    // 清理所有测试文件
    console.log('清理步骤: 删除音乐目录中的测试文件');
    await system.exec(`rm -rf ${musicDir}/1936359_*`, 500);

    await device.pressKey('Esc');
    await closeFileManager(system);
    await clearEnvironment(system);
  });
});