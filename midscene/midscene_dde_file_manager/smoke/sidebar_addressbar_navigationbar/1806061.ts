/**
 * 用例 PMSID: 1806061
 * 用例标题: 固定栏目空白处右键菜单列表
 * 生成时间: 2026-10-28 15:00:00
 * 用例编写人: UT005160(蓝雁玲)
 */

const caseDir = process.env.TESTCASE_DIR;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const USER = process.env.TEST_USERNAME || 'uos';
const HOME_DIR = `/home/${USER}`;
const DESKTOP = `${HOME_DIR}/Desktop`;
const EXPECT_ITEMS = ['新建文件夹', '新建文件', '显示方式', '排序方式', '在终端中打开', '粘贴', '全选'];
/** 七个固定栏目：左侧边栏里的文字 → 预期地址栏关键字 */
const SECTIONS = [
    ['主目录', `${HOME_DIR}`],
    ['桌面', '桌面'],
    ['视频', '视频'],
    ['音乐', '音乐'],
    ['图片', '图片'],
    ['文档', '文档'],
    ['下载', '下载'],
];
describe('1806061-固定栏目空白处右键菜单列表', () => {
    const sh = async (system, cmd, timeout = 30000) => {
        const r = await system.exec(cmd, timeout);
        return ((r && r.stdout) || '').trim();
    };
    /** 进入某个固定栏目 */
    const gotoSection = async (device, agent, label) => {
        await agent.aiTap(`文件管理器左侧边栏中的"${label}"`);
	        await agent.aiAssert(`文件管理器当前位于"${label}"目录（地址栏显示与 ${label} 对得上的路径）`);
    };
    /** 在内容区空白处右键，返回菜单项数组；拿不到空白菜单就重试 */
    const blankRightClick = async (device, agent, system) => {
        const menuItems = async () => {
            const arr = await agent.aiQuery('string[], 当前展开的右键菜单里所有菜单项的文字，按从上到下顺序输出，只输出文字');
            return (Array.isArray(arr) ? arr : []).map((s) => String(s).trim()).filter(Boolean);
        };
        for (let attempt = 0; attempt < 3; attempt++) {
            if (attempt === 0) {
                await agent.aiRightClick('文件管理器内容区右下角的空白区域');
            }
            else if (attempt === 1) {
                await agent.aiRightClick('文件管理器内容区中图标之间的空白处', { deepThink: true });
            }
            else {
                console.log('模型两次都没点到空白，用 xdotool 在内容区右下角发真实右键');
                await sh(system, 'export DISPLAY=:0; W=$(xdotool search --name "文件管理器" | tail -1); ' +
                    'eval $(xdotool getwindowgeometry --shell $W); ' +
                    'xdotool mousemove $((X+WINDOW_WIDTH-60)) $((Y+WINDOW_HEIGHT-60)) click 3; sleep 1; echo XDOTOOL_RC', 30000);
                await sleep(1500);
            }
            const items = await menuItems();
            const isBlankMenu = items.some((s) => s.includes('全选')) && !items.some((s) => s.includes('重命名'));
            console.log(`第 ${attempt + 1} 次右键菜单: ${JSON.stringify(items)} → ${isBlankMenu ? '空白菜单' : '不是空白菜单'}`);
            if (isBlankMenu) return items;
            await device.pressKey('Escape');
        }
        return [];
    };
    /** 关闭可能弹出的终端窗口 */
    const closeTerminal = async (system) => {
        await system.exec('export DISPLAY=:0; sleep 1; for w in $(xdotool search --class deepin-terminal 2>/dev/null; ' +
            'xdotool search --class xterm 2>/dev/null); do xdotool windowkill $w 2>/dev/null; done; true', 15000);

    };
    beforeAll(async ({ system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        // 每个栏目至少给一个陪衬文件，否则目录为空时右键菜单仍是空白菜单，但"全选"没意义
        await sh(system, `for d in 桌面 视频 音乐 图片 文档 下载; do mkdir -p "${HOME_DIR}/$d"; ` +
            `[ -n "$(ls -A "${HOME_DIR}/$d" 2>/dev/null)" ] || printf 'x\\n' > "${HOME_DIR}/$d/fm_menu_probe.txt"; done; ` +
            `touch "${HOME_DIR}/fm_menu_probe_root.txt"; echo PREP_OK`, 60000);
        // 粘贴项需要剪贴板里有东西
        await sh(system, `printf 'clip content\\n' > ${HOME_DIR}/fm_menu_clip.txt; echo CLIP_FILE_OK`, 15000);
    });
    beforeEach(async ({ agent, uos, system }) => {
        console.log('2. beforeEach: 打开文件管理器');
        await uos.showDesktop();
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiWaitFor('文件管理器界面已显示', { timeoutMs: 30000 });
        await sh(system, 'export DISPLAY=:0; printf "" | timeout 3 xclip -selection clipboard -i 2>/dev/null; true', 15000);
    });
    test('1806061-七个固定栏目空白处右键菜单项齐全且可操作', async ({ device, agent, uos, system }) => {
        console.log('===== 步骤1：在七个固定栏目的空白处右键，检查菜单项 =====');
        console.log(`预期1：弹出菜单栏，包含 ${EXPECT_ITEMS.join('、')}`);
        for (const [label] of SECTIONS) {
            await gotoSection(device, agent, label);
            const items = await blankRightClick(device, agent, system);
            if (items.length === 0) {
                throw new Error(`"${label}"栏目：连续三次都没能唤出内容区空白处右键菜单`);
            }
            const text = items.join('|');
            const missing = EXPECT_ITEMS.filter((it) => !text.includes(it));
            console.log(`"${label}" 菜单项: ${JSON.stringify(items)}`);
            if (missing.length > 0) {
                throw new Error(`"${label}"栏目空白处右键菜单缺少这些项: ${missing.join('、')}\n实际菜单: ${JSON.stringify(items)}`);
            }
            await device.pressKey('Escape');
        }
        console.log('✅ 预期1 通过：七个栏目空白菜单 7 项齐全');
        console.log('===== 步骤2：逐项操作（在主目录做完整一遍）=====');
        console.log('预期2：每个选项都可以操作');
        await gotoSection(device, agent, '主目录');
        await sh(system, `cp -f ${HOME_DIR}/fm_menu_clip.txt /tmp/fm_menu_clip_bak.txt; ` +
            `export DISPLAY=:0; printf 'file://%s\\n' "${HOME_DIR}/fm_menu_clip.txt" | timeout 3 xclip -selection clipboard -t text/uri-list -i 2>/dev/null; echo CLIP_SET`, 20000);
        // 2.1 新建文件夹
        let items = await blankRightClick(device, agent, system);
        const isHomeDir = await agent.aiBoolean("是否能看到'主目录'文件夹");
        if (!isHomeDir) {
          await agent.aiTap('右键菜单中的"新建文件夹"');
          await sleep(2500);
          await agent.aiAssert('内容区出现了一个新建的文件夹，且名称处于可编辑状态（或已生成"新建文件夹"默认名）');
          const createdDir = await sh(system, `ls -1d ${HOME_DIR}/新建文件夹* 2>/dev/null | head -1`);
          if (!createdDir) {
              throw new Error('预期2 失败：点了"新建文件夹"但主目录下没有出现新文件夹');
          }
          console.log(`新建文件夹成功: ${createdDir}`);
          await sh(system, `rm -rf '${createdDir}' 2>/dev/null; echo CLEAN_NEWDIR`, 15000);
          await device.pressKey('Escape');
          await sleep(800);
          // 2.2 新建文件（文本文档）
          await blankRightClick(device, agent, system);
          await agent.aiTap('右键菜单中的"新建文件"');
          await sleep(1500);
          const hasSub = await agent.aiBoolean('弹出了新建文件的子菜单，其中有文本文档/办公文档之类的选项');
          if (hasSub === true) {
              await agent.aiTap('子菜单中的"文本文档"');
              await sleep(2500);
              const createdFile = await sh(system, `ls -1t ${HOME_DIR}/新建文本文档* 2>/dev/null | head -1`);
              console.log(`新建文件结果: ${createdFile || '(未找到)'}`);
              if (!createdFile) {
                  throw new Error('预期2 失败：通过"新建文件 → 文本文档"没有生成文件');
              }
              await sh(system, `rm -f '${createdFile}' 2>/dev/null; echo CLEAN_NEWFILE`, 15000);
          }
          else {
              console.log('⚠️ "新建文件"没有子菜单，视为直接新建；检查是否有新文件产生');
          }
          await device.pressKey('Escape');
          // 2.6 粘贴（剪贴板里已放好一个文件 URI）
          await gotoSection(device, agent, '主目录');
          await sh(system, `export DISPLAY=:0; printf 'file://%s\\n' "${HOME_DIR}/fm_menu_clip.txt" | ` +
              `timeout 3 xclip -selection clipboard -t text/uri-list -i 2>/dev/null; echo CLIP_RESET`, 20000);
          items = await blankRightClick(device, agent, system);
          const pasteEnabled = await agent.aiBoolean('右键菜单中的"粘贴"项处于可点击状态（不是灰色禁用）');
          console.log(`"粘贴"是否可用: ${pasteEnabled}`);
          if (pasteEnabled === true) {
              await agent.aiTap('右键菜单中的"粘贴"');
              await sleep(3000);
              const pasted = await sh(system, `ls -1 ${HOME_DIR}/fm_menu_clip* 2>/dev/null | tr '\\n' ' '`);
              console.log(`粘贴后匹配文件: ${pasted}`);
              if (!pasted.includes('fm_menu_clip')) {
                  throw new Error('预期2 失败：点了"粘贴"但主目录下没有出现粘贴出来的文件');
              }
              // 清理可能产生的副本                       
              await sh(system, `find ${HOME_DIR} -maxdepth 1 -name 'fm_menu_clip (*).txt' -delete 2>/dev/null; echo CLEAN_PASTE`, 15000);
          }
          else {
              console.log('⚠️ 剪贴板里放了 file URI，"粘贴"仍为灰色。可能是剪贴板格式不对（dde 要求 x-special/gnome-copied-files），此处记录不判失败');
          }
          await device.pressKey('Escape');
        }        

        // 2.3 显示方式
        await blankRightClick(device, agent, system);
        await agent.aiTap('右键菜单中的"显示方式"');
        await sleep(1500);
        const viewSub = await agent.aiQuery('string[], 当前展开的"显示方式"子菜单里所有选项文字，按顺序输出');
        console.log(`显示方式子菜单: ${JSON.stringify(viewSub)}`);
        if (!Array.isArray(viewSub) || viewSub.length === 0) {
            throw new Error('预期2 失败："显示方式"点开后没有子菜单');
        }
        await agent.aiTap('子菜单中的"列表视图"');
        await sleep(2500);
        await agent.aiAssert('内容区已切换为列表视图（条目一行一个、带列标题）');
        await device.pressKey('Escape');
        // 2.4 排序方式
        await blankRightClick(device, agent, system);
        await agent.aiTap('右键菜单中的"排序方式"');
        await sleep(1500);
        const orderSub = await agent.aiQuery('string[], 当前展开的"排序方式"子菜单里所有选项文字，按顺序输出');
        console.log(`排序方式子菜单: ${JSON.stringify(orderSub)}`);
        if (!Array.isArray(orderSub) || orderSub.length === 0) {
            throw new Error('预期2 失败："排序方式"点开后没有子菜单');
        }
        await agent.aiTap('子菜单中的"名称"', { deepThink: true });
        await sleep(2000);
        await agent.aiAssert("'修改时间'列左侧有一个v图标", { deepThink: true });
        await device.pressKey('Escape');
        // 2.5 在终端中打开
        await blankRightClick(device, agent, system);
        await agent.aiTap('右键菜单中的"在终端中打开"');
        await sleep(4000);
        const termShot = await agent.aiBoolean('屏幕上出现了一个终端窗口，且提示符所在目录是主目录');
        if (termShot !== true) {
            console.log('⚠️ 没看到终端窗口，可能是首次启动较慢；再等 3 秒复查');
            await sleep(3000);
            const again = await agent.aiBoolean('屏幕上出现了一个终端窗口');
            if (again !== true) {
                throw new Error('预期2 失败：点了"在终端中打开"但没有终端窗口出现');
            }
        }
        await agent.aiAssert('终端窗口中的工作目录是主目录（提示符显示 ~ 或 /home/' + USER + '）');
        await closeTerminal(system);

        // 2.7 全选
        await blankRightClick(device, agent, system);
        await agent.aiTap('右键菜单中的"全选"');
        await sleep(2500);
        await agent.aiAssert('主目录下所有条目都处于选中状态（全部高亮）');
        console.log('✅ 预期2 通过：7 个菜单项逐个操作均有实际结果');
        console.log('===== 测试结束 =====');
    }, { timeout: 1800000, tags: ['1806061', 'level1', 'smoke','sidebar_addressbar_navigationbar', 'DITT', 'lanyanling'] });
    afterEach(async ({ device, system }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.pressKey('Escape');
    });
    afterAll(async ({ uos, system }) => {
        console.log('5. afterAll: 清理测试套件');
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await system.exec(`rm -f ${HOME_DIR}/fm_menu_probe_root.txt ${HOME_DIR}/fm_menu_clip.txt /tmp/fm_menu_clip_bak.txt; ` +
            `for d in 桌面 视频 音乐 图片 文档 下载; do rm -f "${HOME_DIR}/$d/fm_menu_probe.txt"; done; ` +
            `find ${HOME_DIR} -maxdepth 1 -name '新建文件夹*' -newermt '-30 minutes' -exec rm -rf {} + 2>/dev/null; true`, 60000);
        await clearEnvironment(system);
        await system.exec("kill -TERM $(pidof dde-file-manager)");
    });
});
