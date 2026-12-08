/**
 * 用例 PMSID: 1834679
 * 用例标题: 【登录】【新用户】切换用户-登录新账户正常
 * 生成时间: 2026-05-15
 * 用例编写人: UT002485（卢燕）
 */

describe('1834679-【登录】【新用户】切换用户-登录新账户正常', () => {
    const testUsers = ['uosA', 'uosB'];
    const testuserPassword = 'test1234';
    const caseDir = process.env.TESTCASE_DIR || '';
    const GREETER_AUTH = '/tmp/greeter.auth';
    const SEAT_ENV = 'XDG_SEAT_PATH=/org/freedesktop/DisplayManager/Seat0';

    beforeAll(async ({ device, system, uos, agent, env }) => {
        console.log('1. beforeAll: 初始化测试套件');
        const { recoverLoginToDesktop } = await import(`${caseDir}midscene_dde/common/remote-common.ts`);
        await recoverLoginToDesktop(agent, device, system, uos, env);
    });

    beforeEach(async ({ agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
        await system.exec('fcitx5-remote -c 2>/dev/null; fcitx-remote -c 2>/dev/null || true');
    });

    test('1834679-切换用户-登录新账户正常', async ({ device, agent, uos, system, env }) => {
        const passWord = env.testPassword || process.env.TEST_PASSWORD || '';
        const originalUserName = env.testUserName || process.env.TEST_USERNAME || 'uos';
        const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

        // ════════ 基础工具（命令内一律不写 $N）════════
        const sh = async (cmd) => {
            const r = await system.exec(cmd);
            return (((r && r.stdout) || '') + '').trim();
        };

        /** 解析会话表：{id,user,seat,state} —— 不用 awk，避免 $N 被外层 shell 吃掉 */
        const listSessions = async () => {
            const raw = await sh('loginctl list-sessions --no-legend 2>/dev/null || true');
            return raw.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
                const c = l.split(/\s+/);
                return { id: c[0], uid: c[1], user: c[2], seat: c[3], tty: c[4], state: c[5] };
            });
        };

        /** 取 seat0 上真正"当前可见"的会话（必须带 Display，排除 c* 这类用户管理器会话） */
        const seatActive = async () => {
            const all = await listSessions();
            for (const s of all) {
                if (s.seat !== 'seat0') continue;
                const d = await sh(`loginctl show-session ${s.id} -p Name -p Display -p Active -p State 2>/dev/null || true`);
                if (!/Active=yes/.test(d)) continue;
                const pick = (k) => ((d.match(new RegExp(`${k}=(\\S*)`)) || [])[1] || '').trim();
                return { id: s.id, user: pick('Name') || s.user, display: pick('Display') || ':0', state: pick('State') };
            }
            return null;
        };

        const userSessionIds = async (userName) => {
            const all = await listSessions();
            return all.filter((s) => s.user === userName && s.seat === 'seat0').map((s) => s.id);
        };

        /** 取 lightdm 的 root X cookie（切用户后用户 cookie 会失效，root cookie 始终有效） */
        const prepareAuth = async () => {
            await sh(
                `echo '${passWord}' | sudo -S cp /var/run/lightdm/root/:0 ${GREETER_AUTH} 2>/dev/null; ` +
                `echo '${passWord}' | sudo -S chmod 644 ${GREETER_AUTH} 2>/dev/null || true`
            );
            return (await sh(`DISPLAY=:0 XAUTHORITY=${GREETER_AUTH} xdotool getdisplaygeometry 2>&1 || true`)).replace(/\n/g, ' ');
        };

        /** 等 X 通道可用（确定性替代 waitForScreenVisible；AI 截图在无图形栈时是旧帧，不可信） */
        const waitXReady = async (label, timeoutMs = 60000) => {
            const deadline = Date.now() + timeoutMs;
            while (Date.now() < deadline) {
                const geo = await prepareAuth();
                if (/\d+\s+\d+/.test(geo)) return true;
                await wait(2000);
            }
            throw new Error(`X 通道不可用（${label}）：lightdm root cookie 也读不到 display :0，图形栈可能已崩溃`);
        };

        /** 在 greeter 上给当前选中的用户输密码并回车 */
        const typePasswordAtGreeter = async (pw) => {
            const pre = `DISPLAY=:0 XAUTHORITY=${GREETER_AUTH}`;
            await sh(`${pre} xdotool search --name 'lightdm-deepin-greeter' windowactivate --sync 2>/dev/null || true`);
            await wait(600);
            // 先点屏幕中央，确保密码框获得真实输入焦点（纯 XTEST 按键在未聚焦时不生效）
            await sh(`${pre} xdotool mousemove 960 560 click 1 2>/dev/null || true`);
            await wait(500);
            await sh(`${pre} xdotool key --clearmodifiers Escape 2>/dev/null || true`);
            await sh(`${pre} xdotool type --delay 90 '${pw}' 2>/dev/null || true`);
            await wait(600);
            await sh(`${pre} xdotool key Return 2>/dev/null || true`);
        };

        /** 等某用户出现 seat0 会话且 Active=yes（不依赖 AI） */
        const waitUserLoggedIn = async (userName, timeoutMs = 90000) => {
            const deadline = Date.now() + timeoutMs;
            let last = '';
            while (Date.now() < deadline) {
                const sid = await userSessionIds(userName);
                if (sid.length) {
                    const d = await sh(`loginctl show-session ${sid[0]} -p Active -p State -p Display 2>/dev/null || true`);
                    last = `${sid[0]}:${d.replace(/\n/g, ',')}`;
                    if (/Active=yes/.test(d)) return { id: sid[0], detail: d };
                }
                await wait(2500);
            }
            throw new Error(`等待 ${userName} 登录超时(${timeoutMs}ms)，最后会话状态: ${last || '无会话'}`);
        };

        /** 确定性登录：登录界面选账户 + 输密码，登录后用 loginctl 复核会话归属
         *  【2026-11-27】原实现走 `dm-tool switch-to-user` + lightdm root cookie 输密码，
         *  本机实测该路径不成立：dm-tool 只把当前会话摘掉，既不拉起 greeter 也不建新会话
         *  （1504361 日志：`state=greeter（greeter进程=0）`），:0 的 X 授权随即失效 →
         *  `X 通道不可用（登录 uosA 前）`。改用 UI 路径（注销→登录界面→切换账户→输密码），
         *  该路径在同环境的 1504361 上连续两次跑通。 */
        const loginAs = async (userName, pw) => {
            for (let attempt = 1; attempt <= 3; attempt++) {
                try {
                    await agent.aiTap('点击页面右下角账户切换图标');
                    await agent.aiTap(`点击账户${userName}`);
                    await wait(1000);
                    await agent.aiTap('请输入密码');
                    await device.typeAscii(pw);
                    await agent.aiTap('解锁按钮');
                    await agent.aiWaitFor('桌面已显示', { timeoutMs: 120000 });
                    const r = await waitUserLoggedIn(userName, 60000);
                    console.log(`  - ${userName} 已登录（会话 ${r.id}，${r.detail.replace(/\n/g, ',')}）`);
                    return r;
                } catch (e) {
                    console.warn(`  ! 第${attempt}次登录 ${userName} 未就绪: ${String(e && e.message || e).slice(0, 160)}`);
                    await wait(3000);
                }
            }
            throw new Error(`连续 3 次未能以 ${userName} 身份登录（UI 切换账户通道）`);
        };

        /** 注销到登录界面（UI 路径；注销后 lightdm 未拉起 greeter 时补一次 dm-tool） */
        const logoutUser = async (userName) => {
            console.log(`  - 注销当前会话（${userName}）到登录界面`);
            await device.pressKey('LeftCtrl', 'LeftAlt', 'Delete');
            await agent.aiWaitFor('电源管理界面已显示');
            await agent.aiTap('注销按钮', { deepThink: true });
            const hasBlocker = await agent.aiBoolean('显示以上程序阻止注销');
            if (hasBlocker) {
                await agent.aiTap('注销按钮');
            }
            try {
                await agent.aiWaitFor('登录界面已显示', { timeoutMs: 120000 });
            } catch (e) {
                console.log('  - 注销后未出现登录界面，补一次 dm-tool switch-to-greeter');
                const out = await sh(`${SEAT_ENV} dm-tool switch-to-greeter 2>&1 | tr '\\n' ' '`);
                if (out) console.log(`  ! dm-tool 回报: ${out.slice(0, 120)}`);
                await agent.aiWaitFor('登录界面已显示', { timeoutMs: 90000 });
            }
            const ids = await userSessionIds(userName);
            console.log(`  - ${userName} 剩余 seat0 会话: ${ids.length ? ids.join(',') : '无'}`);
        };


        /** 断言当前可见桌面归属（确定性会话 + AI 视觉兜底） */
        const assertDesktopOf = async (userName) => {
            const seat = await seatActive();
            if (!seat || seat.user !== userName) {
                throw new Error(`当前可见会话为 ${seat ? `${seat.user}(会话${seat.id})` : '无'}，不是 ${userName}`);
            }
            await agent.aiAssert(`当前已进入 ${userName} 用户的桌面，不再是登录界面或锁屏界面`);
        };

        /** 切到登录界面（优先"切换用户"，原会话保留；失败回退"注销"）
         *  本机 dm-tool 不可用，UI 电源菜单是唯一可靠入口 */
        const switchUserToGreeter = async () => {
            await device.pressKey('LeftCtrl', 'LeftAlt', 'Delete');
            await agent.aiWaitFor('电源管理界面已显示');
            try {
                await agent.aiTap('切换用户按钮', { deepThink: true });
                await agent.aiWaitFor('登录界面已显示', { timeoutMs: 120000 });
                console.log('  - 已通过"切换用户"进入登录界面（原会话保留）');
                return 'switch';
            } catch (e) {
                console.log(`  - "切换用户"未进入登录界面，回退"注销": ${String(e && e.message || e).slice(0, 100)}`);
            }
            await device.pressKey('LeftCtrl', 'LeftAlt', 'Delete');
            try { await agent.aiWaitFor('电源管理界面已显示', { timeoutMs: 20000 }); } catch (e) { /* 可能已不在桌面 */ }
            await agent.aiTap('注销按钮', { deepThink: true });
            const hasBlocker = await agent.aiBoolean('显示以上程序阻止注销');
            if (hasBlocker) {
                await agent.aiTap('注销按钮');
            }
            await agent.aiWaitFor('登录界面已显示', { timeoutMs: 120000 });
            return 'logout';
        };

        // ════════ 前置：幂等创建测试用户 ════════
        for (const userName of testUsers) {
            await system.exec(`id ${userName} >/dev/null 2>&1 || echo '${passWord}' | sudo -S useradd -m ${userName} -s /usr/bin/bash`);
            await system.exec(`echo '${passWord}' | sudo -S su -c 'echo "${userName}:${testuserPassword}" | chpasswd'`);
        }
        console.log(`  - 测试用户已就绪: ${testUsers.join(', ')}`);

        // ════════ 步骤1：切换用户并登录 uosA（原用户会话保留，符合"切换用户"语义）════════
        console.log('[步骤1/5] 切换用户并登录 uosA');
        const uosSeat = await seatActive();
        if (uosSeat && uosSeat.user === originalUserName) {
            console.log(`  - 原用户 ${originalUserName} 会话 ${uosSeat.id} 保持在线（切换用户不注销）`);
        }
        const __switchWay = await switchUserToGreeter();
        console.log(`  - 进入登录界面的方式: ${__switchWay}`);
        await loginAs(testUsers[0], testuserPassword);
        await assertDesktopOf(testUsers[0]);
        console.log('  - uosA 已进入桌面');

        // ════════ 步骤2：注销 uosA → 登录 uosB ════════
        console.log('[步骤2/5] 注销 uosA 后登录 uosB');
        await logoutUser(testUsers[0]);
        await loginAs(testUsers[1], testuserPassword);
        // 新用户首次登录会有桌面介绍欢迎窗，关掉再做断言（关不掉不影响断言）
        try {
            await wait(4000);
            const welcome = await agent.aiBoolean('屏幕上是否有新用户桌面介绍/欢迎窗口', { deepThink: true });
            if (welcome) {
                await agent.aiTap('欢迎窗口的关闭按钮或"知道了"按钮', { deepThink: true });
                await wait(2000);
            } else {
                console.log('  - 未出现欢迎窗口，跳过关闭');
            }
        } catch (e) {
            console.log(`  - 欢迎窗处理跳过: ${String(e && e.message || e).slice(0, 100)}`);
        }
        await assertDesktopOf(testUsers[1]);
        console.log('  - uosB 已进入桌面');

        // ════════ 步骤3：uosB 桌面基础交互（任务栏右键 + 启动器）════════
        console.log('[步骤3/5] 验证任务栏右键菜单与启动器左键');
        // 【2026-11-27】原实现在此调 waitXReady('桌面交互前')，而切换用户后新会话落在 :1，
        //   :0 的 lightdm root cookie 必然读不到 → 误判"图形栈崩溃"。就绪判据已由
        //   assertDesktopOf（loginctl Active=yes + AI 看屏）保证，这里不再重复探测 :0。
        let menuShown = false;
        for (let i = 1; i <= 3 && !menuShown; i++) {
            await device.pressKey('Escape');
            await wait(800);
            try {
                await agent.aiRightClick('当前桌面最底部的任务栏', { deepThink: true });
                await wait(1500);
                menuShown = await agent.aiBoolean('任务栏右键菜单已弹出，能看到"任务栏设置"等菜单项', { deepThink: true });
            } catch (e) {
                console.warn(`  ! 第${i}次任务栏右键异常: ${String(e && e.message || e).slice(0, 120)}`);
            }
            if (!menuShown) await wait(2000);
        }
        if (!menuShown) throw new Error('连续 3 次未能弹出任务栏右键菜单');
        await agent.aiAssert('任务栏右键菜单显示正常');
        await device.pressKey('Escape');
        await wait(1200);

        await agent.aiTap('左下角的启动器按钮', { deepThink: true });
        await wait(2000);
        const launcherShown = await agent.aiBoolean('启动器（应用列表/全屏应用面板）已打开', { deepThink: true });
        if (!launcherShown) {
            await agent.aiTap('左下角的启动器按钮', { deepThink: true });
            await wait(2000);
        }
        await agent.aiAssert('启动器菜单已正常打开，左键点击功能正常');
        await device.pressKey('Escape');
        await wait(1000);

        // ════════ 步骤4：注销 uosB → 切回原用户（activate，不需要密码）════════
        console.log('[步骤4/5] 注销 uosB 后切回原用户');
        await logoutUser(testUsers[1]);
        const backIds = await userSessionIds(originalUserName);
        if (backIds.length) {
            console.log(`  - 原用户 ${originalUserName} 会话仍在（${backIds.join(',')}），直接 activate 切回`);
            const out = await sh(`loginctl activate ${backIds[0]} 2>&1 | tr '\\n' ' '`);
            if (out) console.log(`  ! activate 回报: ${out.slice(0, 120)}`);
            await wait(5000);
        } else {
            console.log(`  - 原用户会话已不存在，走 greeter 登录 ${originalUserName}`);
            await loginAs(originalUserName, passWord);
        }
        const finalSeat = await seatActive();
        if (!finalSeat || finalSeat.user !== originalUserName) {
            throw new Error(`切回原用户失败：当前可见会话为 ${finalSeat ? finalSeat.user : '无'}`);
        }
        await assertDesktopOf(originalUserName);
        console.log('[步骤5/5] 已回到原用户桌面');
    }, { timeout: 1800000, tags: ['1834679', 'level1', 'remote'] });

    afterAll(async ({ uos, agent, device, system, env }) => {
        console.log('5. afterAll: 清理测试套件');
        const passWord = env.testPassword || process.env.TEST_PASSWORD || '';
        const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
        const sh = async (cmd) => {
            const r = await system.exec(cmd);
            return (((r && r.stdout) || '') + '').trim();
        };
        const originalUserName = env.testUserName || process.env.TEST_USERNAME || 'uos';

        // 1) 先把原用户切回来（activate 不需要密码；失败再走 common 的恢复流程）
        try {
            const raw = await sh('loginctl list-sessions --no-legend 2>/dev/null || true');
            const line = raw.split('\n').map((l) => l.trim()).filter(Boolean)
                .find((l) => { const c = l.split(/\s+/); return c[2] === originalUserName && c[3] === 'seat0'; });
            if (line) {
                const sid = line.split(/\s+/)[0];
                await sh(`loginctl activate ${sid} 2>&1 || true`);
                await wait(3000);
                console.log(`  - 已 activate 回 ${originalUserName}（会话 ${sid}）`);
            } else {
                await sh(`XDG_SEAT_PATH=/org/freedesktop/DisplayManager/Seat0 dm-tool switch-to-user ${originalUserName} 2>&1 || true`);
                const { recoverLoginToDesktop } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/remote-common.ts`);
                await recoverLoginToDesktop(agent, device, system, uos, env);
            }
        } catch (e) {
            console.warn(`  ! 恢复原用户桌面失败（不阻断清理）: ${String(e && e.message || e).slice(0, 140)}`);
        }

        // 2) 结束测试用户残留会话后删除用户
        for (const u of testUsers) {
            await system.exec(`echo '${passWord}' | sudo -S loginctl terminate-user ${u} 2>/dev/null || true`);
        }
        await wait(2000);
        for (const deleteUserName of testUsers) {
            await system.exec(`echo '${passWord}' | sudo -S userdel -r ${deleteUserName} 2>/dev/null || true`);
        }
        const left = (await sh(`id ${testUsers[0]} 2>&1 | tr '\\n' ' '`)).slice(0, 120);
        console.log(`  - 清理结果: ${left}`);

        // 3) 清掉可能残留的窗口，回到干净桌面
        try { await uos.closeCurrentWindow(); } catch (e) { /* 远端可能仍在恢复，忽略 */ }
        await wait(1500);
        await system.exec('killall dde-control-center deepin-terminal 2>/dev/null || true');
        try { await uos.showDesktop(); } catch (e) { /* 忽略 */ }
        console.log(`  - 已清理测试用户；当前用户 ${originalUserName}`);
    });
});
