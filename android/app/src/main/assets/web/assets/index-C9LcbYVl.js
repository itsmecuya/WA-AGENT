const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./PairingSessionView-B4x38Igq.js","./rolldown-runtime-8HltpAfk.js","./vendor-motion-mJTYOpsk.js","./qr-code-C7CT17JT.js","./createLucideIcon-Oxq3VLg2.js","./square-CJ0bCxnL.js","./trash-2-C48vnnli.js","./triangle-alert-tLbPBaj-.js","./hard-drive-CK0LIoGr.js","./x-D50sVOrZ.js","./clock-D67shP_E.js","./loader-circle-DdAH44Tx.js","./BotFeaturesView-CWlU_8Po.js","./groupIdentity-Dbce-jhf.js","./save-DHvXHLz_.js","./scan-eye-BgUGm5X-.js","./circle-check-B3AJVTNL.js","./message-square-BvUQYQCs.js","./wallet-D6jGiBX4.js","./plus-C0fnGjlw.js","./database-BOVeN92d.js","./history-D8kItT7e.js","./layers-ArHDLAeI.js","./archive-B7-c8q6B.js","./chart-column-jgL3yQdJ.js","./shield-B-Hv5zUu.js","./upload-vm91JJlE.js","./user-x-DCmJP_HF.js","./ListsFilterView-DkE-sJBU.js","./star-DzFoGrTI.js","./PostStoryView-DXfMaSPP.js","./image-ozqALbc_.js","./video-D7gE_fZ9.js","./mic-D21iiafq.js","./ContactsMediaView-DYFBkO_Z.js","./apiBase-BYb2wMRv.js","./calendar-CYWihsfl.js","./file-text-BOaMTNd3.js","./image-off-DNZ0MNES.js","./music-Cx6rmwuQ.js","./LogsBridgeView-WTiz4avg.js","./flask-conical-Cj-Dijvy.js","./pause-BYhK33e5.js","./arrow-down-DzbRPQKH.js","./DependenciesDocsView-gq-Qj3tE.js","./MarkdownRenderer-D1_e7oLh.js","./githubReadme-U_0vn4Np.js","./GitHubPage-h0ggqSmW.js","./wifi-off-DKqUA086.js","./AboutView-1j8f2yOg.js","./code-xml-Dkuxh3jG.js","./PluginEcosystemView-CNHUB9ub.js","./circle-x-QqrGgKa_.js","./AutomationStudioView-CdYk-DJA.js","./ControlRoutingView-D_KawA2r.js","./PrivateChatForwarderPanel-BUUXCASF.js","./pencil-ykgFqvfE.js","./SchedulerBroadcastView-D1QOoBSE.js","./QrPdfAiToolsView-YKuKXZtu.js","./share-2-MZtnKLQF.js","./SystemControlView-qTXu9wls.js","./bluetooth-BHAeL3O_.js","./MultiBotView-t0UhR_Hu.js","./pen-line-DYIbFTDy.js","./BusinessStoreView-BrT0ADx3.js","./megaphone--JuqPvz7.js","./PaymentSettingsView-BdMkJlv4.js","./PersonalReminderTodoView-l3Spwtpz.js","./PersonalVaultView-Dbme3vhF.js","./StudentWorkspaceView-C50xb-Z5.js"])))=>i.map(i=>d[i]);
import { a as __toESM, t as __commonJSMin } from "./rolldown-runtime-8HltpAfk.js";
import { t as require_client } from "./vendor-react-7Zen7-g2.js";
import { a as require_react, i as require_jsx_runtime, n as useReducedMotion, r as AnimatePresence, t as motion } from "./vendor-motion-mJTYOpsk.js";
import { A as onUnauthorized, B as classifyApiFailure, C as notifyUnauthorized, D as onOwnerLocked, E as onMediaTicketChange, F as setSessionToken, G as createTimeoutAbortReason, H as createCorrelationId, I as updateLocalRuntimeStatusFromEvent, J as isLifecycleAbortError, K as isGeminiOrAiEndpoint, L as CuyaraClassifiedError, M as setOwnerReauthToken, N as setOwnerToken, O as onOwnerReauthRequired, P as setRemoteToken, R as StaleBotContextError, S as notifyRemoteTokenInvalid, T as onLocalRuntimeStatusChange, U as createInitialPluginRegistryLoadState, V as computeBackoffDelayMs, W as createLifecycleAbortReason, X as normalizeAbortReason, Y as isTimeoutAbortError, _ as isLocalEmbeddedRuntimeReady, a as ensureMediaTicket, b as notifyOwnerLocked, c as getDashboardToken, d as getOwnerToken, f as getPendingRemotePairingCode, g as isLocalEmbeddedAndroidMode, h as getWsUrl, i as clearPendingRemotePairingCode, j as setDashboardToken, k as onRemoteTokenInvalid, l as getLocalEmbeddedUnavailableError, m as getSessionToken, n as buildAuthenticatedMediaUrl, o as getApiUrl, p as getRemoteToken, q as isIdempotentRequest, r as clearOwnerSecurityTokens, s as getAuthHeaders, u as getLocalRuntimeStatus, v as isRemoteBrowserClient, w as onDashboardTokenInvalid, x as notifyOwnerReauthRequired, y as notifyDashboardTokenInvalid, z as backendReliability } from "./apiBase-BYb2wMRv.js";
import { t as CircleCheck } from "./circle-check-B3AJVTNL.js";
import { t as TriangleAlert } from "./triangle-alert-tLbPBaj-.js";
import { t as CircleX } from "./circle-x-QqrGgKa_.js";
import { t as LoaderCircle } from "./loader-circle-DdAH44Tx.js";
import { t as QrCode } from "./qr-code-C7CT17JT.js";
import { t as Square } from "./square-CJ0bCxnL.js";
import { t as WifiOff } from "./wifi-off-DKqUA086.js";
import { t as createLucideIcon } from "./createLucideIcon-Oxq3VLg2.js";
import { t as X } from "./x-D50sVOrZ.js";
import { a as resolveMarkdownImageSrc, i as resolveMarkdownHref } from "./githubReadme-U_0vn4Np.js";
// \0vite/modulepreload-polyfill.js
(function polyfill() {
	const relList = document.createElement("link").relList;
	if (relList && relList.supports && relList.supports("modulepreload")) return;
	for (const link of document.querySelectorAll("link[rel=\"modulepreload\"]")) processPreload(link);
	new MutationObserver((mutations) => {
		for (const mutation of mutations) {
			if (mutation.type !== "childList") continue;
			for (const node of mutation.addedNodes) if (node.tagName === "LINK" && node.rel === "modulepreload") processPreload(node);
		}
	}).observe(document, {
		childList: true,
		subtree: true
	});
	function getFetchOpts(link) {
		const fetchOpts = {};
		if (link.integrity) fetchOpts.integrity = link.integrity;
		if (link.referrerPolicy) fetchOpts.referrerPolicy = link.referrerPolicy;
		if (link.crossOrigin === "use-credentials") fetchOpts.credentials = "include";
		else if (link.crossOrigin === "anonymous") fetchOpts.credentials = "omit";
		else fetchOpts.credentials = "same-origin";
		return fetchOpts;
	}
	function processPreload(link) {
		if (link.ep) return;
		link.ep = true;
		const fetchOpts = getFetchOpts(link);
		fetch(link.href, fetchOpts);
	}
})();
// node_modules/@fontsource-variable/plus-jakarta-sans/index.css
var import_client = require_client();
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Activity = createLucideIcon("activity", [["path", {
	d: "M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2",
	key: "169zse"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var AlarmClock = createLucideIcon("alarm-clock", [
	["circle", {
		cx: "12",
		cy: "13",
		r: "8",
		key: "3y4lt7"
	}],
	["path", {
		d: "M12 9v4l2 2",
		key: "1c63tq"
	}],
	["path", {
		d: "M5 3 2 6",
		key: "18tl5t"
	}],
	["path", {
		d: "m22 6-3-3",
		key: "1opdir"
	}],
	["path", {
		d: "M6.38 18.7 4 21",
		key: "17xu3x"
	}],
	["path", {
		d: "M17.64 18.67 20 21",
		key: "kv2oe2"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ArrowRight = createLucideIcon("arrow-right", [["path", {
	d: "M5 12h14",
	key: "1ays0h"
}], ["path", {
	d: "m12 5 7 7-7 7",
	key: "xquz4c"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ArrowUpRight = createLucideIcon("arrow-up-right", [["path", {
	d: "M7 7h10v10",
	key: "1tivn9"
}], ["path", {
	d: "M7 17 17 7",
	key: "1vkiza"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Ban = createLucideIcon("ban", [["path", {
	d: "M4.929 4.929 19.07 19.071",
	key: "196cmz"
}], ["circle", {
	cx: "12",
	cy: "12",
	r: "10",
	key: "1mglay"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var BatteryCharging = createLucideIcon("battery-charging", [
	["path", {
		d: "m11 7-3 5h4l-3 5",
		key: "b4a64w"
	}],
	["path", {
		d: "M14.856 6H16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.935",
		key: "lre1cr"
	}],
	["path", {
		d: "M22 14v-4",
		key: "14q9d5"
	}],
	["path", {
		d: "M5.14 18H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2.936",
		key: "13q5k0"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var BellRing = createLucideIcon("bell-ring", [
	["path", {
		d: "M10.268 21a2 2 0 0 0 3.464 0",
		key: "vwvbt9"
	}],
	["path", {
		d: "M22 8c0-2.3-.8-4.3-2-6",
		key: "5bb3ad"
	}],
	["path", {
		d: "M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326",
		key: "11g9vi"
	}],
	["path", {
		d: "M4 2C2.8 3.7 2 5.7 2 8",
		key: "tap9e0"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Bell = createLucideIcon("bell", [["path", {
	d: "M10.268 21a2 2 0 0 0 3.464 0",
	key: "vwvbt9"
}], ["path", {
	d: "M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326",
	key: "11g9vi"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Blocks = createLucideIcon("blocks", [["path", {
	d: "M10 22V7a1 1 0 0 0-1-1H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5a1 1 0 0 0-1-1H2",
	key: "1ah6g2"
}], ["rect", {
	x: "14",
	y: "2",
	width: "8",
	height: "8",
	rx: "1",
	key: "88lufb"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var BookOpen = createLucideIcon("book-open", [["path", {
	d: "M12 7v14",
	key: "1akyts"
}], ["path", {
	d: "M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z",
	key: "ruj8y"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Bot = createLucideIcon("bot", [
	["path", {
		d: "M12 8V4H8",
		key: "hb8ula"
	}],
	["rect", {
		width: "16",
		height: "12",
		x: "4",
		y: "8",
		rx: "2",
		key: "enze0r"
	}],
	["path", {
		d: "M2 14h2",
		key: "vft8re"
	}],
	["path", {
		d: "M20 14h2",
		key: "4cs60a"
	}],
	["path", {
		d: "M15 13v2",
		key: "1xurst"
	}],
	["path", {
		d: "M9 13v2",
		key: "rq6x2g"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var CalendarClock = createLucideIcon("calendar-clock", [
	["path", {
		d: "M16 14v2.2l1.6 1",
		key: "fo4ql5"
	}],
	["path", {
		d: "M16 2v4",
		key: "4m81vk"
	}],
	["path", {
		d: "M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5",
		key: "1osxxc"
	}],
	["path", {
		d: "M3 10h5",
		key: "r794hk"
	}],
	["path", {
		d: "M8 2v4",
		key: "1cmpym"
	}],
	["circle", {
		cx: "16",
		cy: "16",
		r: "6",
		key: "qoo3c4"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Check = createLucideIcon("check", [["path", {
	d: "M20 6 9 17l-5-5",
	key: "1gmf2c"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var CircleQuestionMark = createLucideIcon("circle-question-mark", [
	["circle", {
		cx: "12",
		cy: "12",
		r: "10",
		key: "1mglay"
	}],
	["path", {
		d: "M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3",
		key: "1u773s"
	}],
	["path", {
		d: "M12 17h.01",
		key: "p32p05"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Compass = createLucideIcon("compass", [["path", {
	d: "m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z",
	key: "9ktpf1"
}], ["circle", {
	cx: "12",
	cy: "12",
	r: "10",
	key: "1mglay"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Copy = createLucideIcon("copy", [["rect", {
	width: "14",
	height: "14",
	x: "8",
	y: "8",
	rx: "2",
	ry: "2",
	key: "17jyea"
}], ["path", {
	d: "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2",
	key: "zix9uf"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Cpu = createLucideIcon("cpu", [
	["path", {
		d: "M12 20v2",
		key: "1lh1kg"
	}],
	["path", {
		d: "M12 2v2",
		key: "tus03m"
	}],
	["path", {
		d: "M17 20v2",
		key: "1rnc9c"
	}],
	["path", {
		d: "M17 2v2",
		key: "11trls"
	}],
	["path", {
		d: "M2 12h2",
		key: "1t8f8n"
	}],
	["path", {
		d: "M2 17h2",
		key: "7oei6x"
	}],
	["path", {
		d: "M2 7h2",
		key: "asdhe0"
	}],
	["path", {
		d: "M20 12h2",
		key: "1q8mjw"
	}],
	["path", {
		d: "M20 17h2",
		key: "1fpfkl"
	}],
	["path", {
		d: "M20 7h2",
		key: "1o8tra"
	}],
	["path", {
		d: "M7 20v2",
		key: "4gnj0m"
	}],
	["path", {
		d: "M7 2v2",
		key: "1i4yhu"
	}],
	["rect", {
		x: "4",
		y: "4",
		width: "16",
		height: "16",
		rx: "2",
		key: "1vbyd7"
	}],
	["rect", {
		x: "8",
		y: "8",
		width: "8",
		height: "8",
		rx: "1",
		key: "z9xiuo"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var CreditCard = createLucideIcon("credit-card", [["rect", {
	width: "20",
	height: "14",
	x: "2",
	y: "5",
	rx: "2",
	key: "ynyp8z"
}], ["line", {
	x1: "2",
	x2: "22",
	y1: "10",
	y2: "10",
	key: "1b3vmo"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Download = createLucideIcon("download", [
	["path", {
		d: "M12 15V3",
		key: "m9g1x1"
	}],
	["path", {
		d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",
		key: "ih7n3h"
	}],
	["path", {
		d: "m7 10 5 5 5-5",
		key: "brsn70"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ExternalLink = createLucideIcon("external-link", [
	["path", {
		d: "M15 3h6v6",
		key: "1q9fwt"
	}],
	["path", {
		d: "M10 14 21 3",
		key: "gplh6r"
	}],
	["path", {
		d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
		key: "a6xqqp"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var EyeOff = createLucideIcon("eye-off", [
	["path", {
		d: "M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49",
		key: "ct8e1f"
	}],
	["path", {
		d: "M14.084 14.158a3 3 0 0 1-4.242-4.242",
		key: "151rxh"
	}],
	["path", {
		d: "M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143",
		key: "13bj9a"
	}],
	["path", {
		d: "m2 2 20 20",
		key: "1ooewy"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Eye = createLucideIcon("eye", [["path", {
	d: "M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0",
	key: "1nclc0"
}], ["circle", {
	cx: "12",
	cy: "12",
	r: "3",
	key: "1v7zrd"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var FilePlus2 = createLucideIcon("file-plus-2", [
	["path", {
		d: "M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4",
		key: "1pf5j1"
	}],
	["path", {
		d: "M14 2v4a2 2 0 0 0 2 2h4",
		key: "tnqrlb"
	}],
	["path", {
		d: "M3 15h6",
		key: "4e2qda"
	}],
	["path", {
		d: "M6 12v6",
		key: "1u72j0"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var FolderArchive = createLucideIcon("folder-archive", [
	["circle", {
		cx: "15",
		cy: "19",
		r: "2",
		key: "u2pros"
	}],
	["path", {
		d: "M20.9 19.8A2 2 0 0 0 22 18V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h5.1",
		key: "1jj40k"
	}],
	["path", {
		d: "M15 11v-1",
		key: "cntcp"
	}],
	["path", {
		d: "M15 17v-2",
		key: "1279jj"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var FolderLock = createLucideIcon("folder-lock", [
	["rect", {
		width: "8",
		height: "5",
		x: "14",
		y: "17",
		rx: "1",
		key: "19aais"
	}],
	["path", {
		d: "M10 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v2.5",
		key: "1w6v7t"
	}],
	["path", {
		d: "M20 17v-2a2 2 0 1 0-4 0v2",
		key: "pwaxnr"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Forward = createLucideIcon("forward", [["path", {
	d: "m15 17 5-5-5-5",
	key: "nf172w"
}], ["path", {
	d: "M4 18v-2a4 4 0 0 1 4-4h12",
	key: "jmiej9"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var GitBranch = createLucideIcon("git-branch", [
	["line", {
		x1: "6",
		x2: "6",
		y1: "3",
		y2: "15",
		key: "17qcm7"
	}],
	["circle", {
		cx: "18",
		cy: "6",
		r: "3",
		key: "1h7g24"
	}],
	["circle", {
		cx: "6",
		cy: "18",
		r: "3",
		key: "fqmcym"
	}],
	["path", {
		d: "M18 9a9 9 0 0 1-9 9",
		key: "n2h4wq"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var GraduationCap = createLucideIcon("graduation-cap", [
	["path", {
		d: "M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z",
		key: "j76jl0"
	}],
	["path", {
		d: "M22 10v6",
		key: "1lu8f3"
	}],
	["path", {
		d: "M6 12.5V16a6 3 0 0 0 12 0v-3.5",
		key: "1r8lef"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Globe = createLucideIcon("globe", [
	["circle", {
		cx: "12",
		cy: "12",
		r: "10",
		key: "1mglay"
	}],
	["path", {
		d: "M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20",
		key: "13o1zl"
	}],
	["path", {
		d: "M2 12h20",
		key: "9i4pu4"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Heart = createLucideIcon("heart", [["path", {
	d: "M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5",
	key: "mvr1a0"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var House = createLucideIcon("house", [["path", {
	d: "M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8",
	key: "5wwlr5"
}], ["path", {
	d: "M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
	key: "r6nss1"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Info = createLucideIcon("info", [
	["circle", {
		cx: "12",
		cy: "12",
		r: "10",
		key: "1mglay"
	}],
	["path", {
		d: "M12 16v-4",
		key: "1dtifu"
	}],
	["path", {
		d: "M12 8h.01",
		key: "e9boi3"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var KeyRound = createLucideIcon("key-round", [["path", {
	d: "M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z",
	key: "1s6t7t"
}], ["circle", {
	cx: "16.5",
	cy: "7.5",
	r: ".5",
	fill: "currentColor",
	key: "w0ekpg"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Languages = createLucideIcon("languages", [
	["path", {
		d: "m5 8 6 6",
		key: "1wu5hv"
	}],
	["path", {
		d: "m4 14 6-6 2-3",
		key: "1k1g8d"
	}],
	["path", {
		d: "M2 5h12",
		key: "or177f"
	}],
	["path", {
		d: "M7 2h1",
		key: "1t2jsx"
	}],
	["path", {
		d: "m22 22-5-10-5 10",
		key: "don7ne"
	}],
	["path", {
		d: "M14 18h6",
		key: "1m8k6r"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var LayoutDashboard = createLucideIcon("layout-dashboard", [
	["rect", {
		width: "7",
		height: "9",
		x: "3",
		y: "3",
		rx: "1",
		key: "10lvy0"
	}],
	["rect", {
		width: "7",
		height: "5",
		x: "14",
		y: "3",
		rx: "1",
		key: "16une8"
	}],
	["rect", {
		width: "7",
		height: "9",
		x: "14",
		y: "12",
		rx: "1",
		key: "1hutg5"
	}],
	["rect", {
		width: "7",
		height: "5",
		x: "3",
		y: "16",
		rx: "1",
		key: "ldoo1y"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var LifeBuoy = createLucideIcon("life-buoy", [
	["circle", {
		cx: "12",
		cy: "12",
		r: "10",
		key: "1mglay"
	}],
	["path", {
		d: "m4.93 4.93 4.24 4.24",
		key: "1ymg45"
	}],
	["path", {
		d: "m14.83 9.17 4.24-4.24",
		key: "1cb5xl"
	}],
	["path", {
		d: "m14.83 14.83 4.24 4.24",
		key: "q42g0n"
	}],
	["path", {
		d: "m9.17 14.83-4.24 4.24",
		key: "bqpfvv"
	}],
	["circle", {
		cx: "12",
		cy: "12",
		r: "4",
		key: "4exip2"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var LocateFixed = createLucideIcon("locate-fixed", [
	["line", {
		x1: "2",
		x2: "5",
		y1: "12",
		y2: "12",
		key: "bvdh0s"
	}],
	["line", {
		x1: "19",
		x2: "22",
		y1: "12",
		y2: "12",
		key: "1tbv5k"
	}],
	["line", {
		x1: "12",
		x2: "12",
		y1: "2",
		y2: "5",
		key: "11lu5j"
	}],
	["line", {
		x1: "12",
		x2: "12",
		y1: "19",
		y2: "22",
		key: "x3vr5v"
	}],
	["circle", {
		cx: "12",
		cy: "12",
		r: "7",
		key: "fim9np"
	}],
	["circle", {
		cx: "12",
		cy: "12",
		r: "3",
		key: "1v7zrd"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Lock = createLucideIcon("lock", [["rect", {
	width: "18",
	height: "11",
	x: "3",
	y: "11",
	rx: "2",
	ry: "2",
	key: "1w4ew1"
}], ["path", {
	d: "M7 11V7a5 5 0 0 1 10 0v4",
	key: "fwvmzm"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var LogIn = createLucideIcon("log-in", [
	["path", {
		d: "m10 17 5-5-5-5",
		key: "1bsop3"
	}],
	["path", {
		d: "M15 12H3",
		key: "6jk70r"
	}],
	["path", {
		d: "M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4",
		key: "u53s6r"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var LogOut = createLucideIcon("log-out", [
	["path", {
		d: "m16 17 5-5-5-5",
		key: "1bji2h"
	}],
	["path", {
		d: "M21 12H9",
		key: "dn1m92"
	}],
	["path", {
		d: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4",
		key: "1uf3rs"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var MapPin = createLucideIcon("map-pin", [["path", {
	d: "M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0",
	key: "1r0f0z"
}], ["circle", {
	cx: "12",
	cy: "10",
	r: "3",
	key: "ilqhr7"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Menu = createLucideIcon("menu", [
	["path", {
		d: "M4 5h16",
		key: "1tepv9"
	}],
	["path", {
		d: "M4 12h16",
		key: "1lakjw"
	}],
	["path", {
		d: "M4 19h16",
		key: "1djgab"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var MessageCircle = createLucideIcon("message-circle", [["path", {
	d: "M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719",
	key: "1sd12s"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Moon = createLucideIcon("moon", [["path", {
	d: "M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401",
	key: "kfwtm"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Package = createLucideIcon("package", [
	["path", {
		d: "M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z",
		key: "1a0edw"
	}],
	["path", {
		d: "M12 22V12",
		key: "d0xqtd"
	}],
	["polyline", {
		points: "3.29 7 12 12 20.71 7",
		key: "ousv84"
	}],
	["path", {
		d: "m7.5 4.27 9 5.15",
		key: "1c824w"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Palette = createLucideIcon("palette", [
	["path", {
		d: "M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z",
		key: "e79jfc"
	}],
	["circle", {
		cx: "13.5",
		cy: "6.5",
		r: ".5",
		fill: "currentColor",
		key: "1okk4w"
	}],
	["circle", {
		cx: "17.5",
		cy: "10.5",
		r: ".5",
		fill: "currentColor",
		key: "f64h9f"
	}],
	["circle", {
		cx: "6.5",
		cy: "12.5",
		r: ".5",
		fill: "currentColor",
		key: "qy21gx"
	}],
	["circle", {
		cx: "8.5",
		cy: "7.5",
		r: ".5",
		fill: "currentColor",
		key: "fotxhn"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var PhoneOff = createLucideIcon("phone-off", [
	["path", {
		d: "M10.1 13.9a14 14 0 0 0 3.732 2.668 1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2 18 18 0 0 1-12.728-5.272",
		key: "1wngk7"
	}],
	["path", {
		d: "M22 2 2 22",
		key: "y4kqgn"
	}],
	["path", {
		d: "M4.76 13.582A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 .244.473",
		key: "10hv5p"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Play = createLucideIcon("play", [["path", {
	d: "M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z",
	key: "10ikf1"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var PlugZap = createLucideIcon("plug-zap", [
	["path", {
		d: "M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z",
		key: "goz73y"
	}],
	["path", {
		d: "m2 22 3-3",
		key: "19mgm9"
	}],
	["path", {
		d: "M7.5 13.5 10 11",
		key: "7xgeeb"
	}],
	["path", {
		d: "M10.5 16.5 13 14",
		key: "10btkg"
	}],
	["path", {
		d: "m18 3-4 4h6l-4 4",
		key: "16psg9"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Power = createLucideIcon("power", [["path", {
	d: "M12 2v10",
	key: "mnfbl"
}], ["path", {
	d: "M18.4 6.6a9 9 0 1 1-12.77.04",
	key: "obofu9"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Radio = createLucideIcon("radio", [
	["path", {
		d: "M16.247 7.761a6 6 0 0 1 0 8.478",
		key: "1fwjs5"
	}],
	["path", {
		d: "M19.075 4.933a10 10 0 0 1 0 14.134",
		key: "ehdyv1"
	}],
	["path", {
		d: "M4.925 19.067a10 10 0 0 1 0-14.134",
		key: "1q22gi"
	}],
	["path", {
		d: "M7.753 16.239a6 6 0 0 1 0-8.478",
		key: "r2q7qm"
	}],
	["circle", {
		cx: "12",
		cy: "12",
		r: "2",
		key: "1c9p78"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var RefreshCw = createLucideIcon("refresh-cw", [
	["path", {
		d: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8",
		key: "v9h5vc"
	}],
	["path", {
		d: "M21 3v5h-5",
		key: "1q7to0"
	}],
	["path", {
		d: "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16",
		key: "3uifl3"
	}],
	["path", {
		d: "M8 16H3v5",
		key: "1cv678"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var RotateCcw = createLucideIcon("rotate-ccw", [["path", {
	d: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8",
	key: "1357e3"
}], ["path", {
	d: "M3 3v5h5",
	key: "1xhq8a"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var RotateCw = createLucideIcon("rotate-cw", [["path", {
	d: "M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8",
	key: "1p45f6"
}], ["path", {
	d: "M21 3v5h-5",
	key: "1q7to0"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ScrollText = createLucideIcon("scroll-text", [
	["path", {
		d: "M15 12h-5",
		key: "r7krc0"
	}],
	["path", {
		d: "M15 8h-5",
		key: "1khuty"
	}],
	["path", {
		d: "M19 17V5a2 2 0 0 0-2-2H4",
		key: "zz82l3"
	}],
	["path", {
		d: "M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3",
		key: "1ph1d7"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Search = createLucideIcon("search", [["path", {
	d: "m21 21-4.34-4.34",
	key: "14j7rj"
}], ["circle", {
	cx: "11",
	cy: "11",
	r: "8",
	key: "4ej97u"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Send = createLucideIcon("send", [["path", {
	d: "M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z",
	key: "1ffxy3"
}], ["path", {
	d: "m21.854 2.147-10.94 10.939",
	key: "12cjpa"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Settings = createLucideIcon("settings", [["path", {
	d: "M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915",
	key: "1i5ecw"
}], ["circle", {
	cx: "12",
	cy: "12",
	r: "3",
	key: "1v7zrd"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ShieldAlert = createLucideIcon("shield-alert", [
	["path", {
		d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
		key: "oel41y"
	}],
	["path", {
		d: "M12 8v4",
		key: "1got3b"
	}],
	["path", {
		d: "M12 16h.01",
		key: "1drbdi"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ShieldBan = createLucideIcon("shield-ban", [["path", {
	d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
	key: "oel41y"
}], ["path", {
	d: "m4.243 5.21 14.39 12.472",
	key: "1c9a7c"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var ShieldCheck = createLucideIcon("shield-check", [["path", {
	d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
	key: "oel41y"
}], ["path", {
	d: "m9 12 2 2 4-4",
	key: "dzmm74"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var SlidersVertical = createLucideIcon("sliders-vertical", [
	["path", {
		d: "M10 8h4",
		key: "1sr2af"
	}],
	["path", {
		d: "M12 21v-9",
		key: "17s77i"
	}],
	["path", {
		d: "M12 8V3",
		key: "13r4qs"
	}],
	["path", {
		d: "M17 16h4",
		key: "h1uq16"
	}],
	["path", {
		d: "M19 12V3",
		key: "o1uvq1"
	}],
	["path", {
		d: "M19 21v-5",
		key: "qua636"
	}],
	["path", {
		d: "M3 14h4",
		key: "bcjad9"
	}],
	["path", {
		d: "M5 10V3",
		key: "cb8scm"
	}],
	["path", {
		d: "M5 21v-7",
		key: "1w1uti"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var SlidersHorizontal = createLucideIcon("sliders-horizontal", [
	["path", {
		d: "M10 5H3",
		key: "1qgfaw"
	}],
	["path", {
		d: "M12 19H3",
		key: "yhmn1j"
	}],
	["path", {
		d: "M14 3v4",
		key: "1sua03"
	}],
	["path", {
		d: "M16 17v4",
		key: "1q0r14"
	}],
	["path", {
		d: "M21 12h-9",
		key: "1o4lsq"
	}],
	["path", {
		d: "M21 19h-5",
		key: "1rlt1p"
	}],
	["path", {
		d: "M21 5h-7",
		key: "1oszz2"
	}],
	["path", {
		d: "M8 10v4",
		key: "tgpxqk"
	}],
	["path", {
		d: "M8 12H3",
		key: "a7s4jb"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Smartphone = createLucideIcon("smartphone", [["rect", {
	width: "14",
	height: "20",
	x: "5",
	y: "2",
	rx: "2",
	ry: "2",
	key: "1yt0o3"
}], ["path", {
	d: "M12 18h.01",
	key: "mhygvu"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Sparkles = createLucideIcon("sparkles", [
	["path", {
		d: "M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z",
		key: "1s2grr"
	}],
	["path", {
		d: "M20 2v4",
		key: "1rf3ol"
	}],
	["path", {
		d: "M22 4h-4",
		key: "gwowj6"
	}],
	["circle", {
		cx: "4",
		cy: "20",
		r: "2",
		key: "6kqj1y"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Store = createLucideIcon("store", [
	["path", {
		d: "M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5",
		key: "slp6dd"
	}],
	["path", {
		d: "M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244",
		key: "o0xfot"
	}],
	["path", {
		d: "M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05",
		key: "wn3emo"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Sun = createLucideIcon("sun", [
	["circle", {
		cx: "12",
		cy: "12",
		r: "4",
		key: "4exip2"
	}],
	["path", {
		d: "M12 2v2",
		key: "tus03m"
	}],
	["path", {
		d: "M12 20v2",
		key: "1lh1kg"
	}],
	["path", {
		d: "m4.93 4.93 1.41 1.41",
		key: "149t6j"
	}],
	["path", {
		d: "m17.66 17.66 1.41 1.41",
		key: "ptbguv"
	}],
	["path", {
		d: "M2 12h2",
		key: "1t8f8n"
	}],
	["path", {
		d: "M20 12h2",
		key: "1q8mjw"
	}],
	["path", {
		d: "m6.34 17.66-1.41 1.41",
		key: "1m8zz5"
	}],
	["path", {
		d: "m19.07 4.93-1.41 1.41",
		key: "1shlcs"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Terminal = createLucideIcon("terminal", [["path", {
	d: "M12 19h8",
	key: "baeox8"
}], ["path", {
	d: "m4 17 6-6-6-6",
	key: "1yngyt"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Thermometer = createLucideIcon("thermometer", [["path", {
	d: "M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z",
	key: "17jzev"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var UserPlus = createLucideIcon("user-plus", [
	["path", {
		d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
		key: "1yyitq"
	}],
	["circle", {
		cx: "9",
		cy: "7",
		r: "4",
		key: "nufk8"
	}],
	["line", {
		x1: "19",
		x2: "19",
		y1: "8",
		y2: "14",
		key: "1bvyxn"
	}],
	["line", {
		x1: "22",
		x2: "16",
		y1: "11",
		y2: "11",
		key: "1shjgl"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var User = createLucideIcon("user", [["path", {
	d: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2",
	key: "975kel"
}], ["circle", {
	cx: "12",
	cy: "7",
	r: "4",
	key: "17ys0d"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Users = createLucideIcon("users", [
	["path", {
		d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
		key: "1yyitq"
	}],
	["path", {
		d: "M16 3.128a4 4 0 0 1 0 7.744",
		key: "16gr8j"
	}],
	["path", {
		d: "M22 21v-2a4 4 0 0 0-3-3.87",
		key: "kshegd"
	}],
	["circle", {
		cx: "9",
		cy: "7",
		r: "4",
		key: "nufk8"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Wifi = createLucideIcon("wifi", [
	["path", {
		d: "M12 20h.01",
		key: "zekei9"
	}],
	["path", {
		d: "M2 8.82a15 15 0 0 1 20 0",
		key: "dnpr2z"
	}],
	["path", {
		d: "M5 12.859a10 10 0 0 1 14 0",
		key: "1x1e6c"
	}],
	["path", {
		d: "M8.5 16.429a5 5 0 0 1 7 0",
		key: "1bycff"
	}]
]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Workflow = createLucideIcon("workflow", [
	["rect", {
		width: "8",
		height: "8",
		x: "3",
		y: "3",
		rx: "2",
		key: "by2w9f"
	}],
	["path", {
		d: "M7 11v4a2 2 0 0 0 2 2h4",
		key: "xkn7yn"
	}],
	["rect", {
		width: "8",
		height: "8",
		x: "13",
		y: "13",
		rx: "2",
		key: "1cgmvn"
	}]
]);
// src/core/designTokens.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
/**
* Centralized Design Tokens for CUYARA Core
*
* Primary Visual Identity: AMOLED Black + Purple Liquid Glass
* - Dominant AMOLED black foundation (#030303 / #08080C)
* - Translucent glass surfaces (#0D0D12 / #13121A) with fine borders rgba(255,255,255,0.08)
* - Restrained purple accent hierarchy (#9333EA primary, #A855F7 secondary, #C084FC lavender)
* - Semantic states remain strictly distinct (emerald connected/success, amber warning, rose error)
*
* Legacy OBSIDIAN_EMERALD_TOKENS export is preserved for backward compatibility with existing tests.
*/
var LIQUID_GLASS_TOKENS = {
	themeName: "AMOLED Purple Liquid Glass",
	themeId: "amoled-purple-liquid-glass",
	productName: "CUYARA Core",
	packageId: "com.cuyara.core",
	colors: {
		background: "#030303",
		backgroundSecondary: "#08080C",
		surface: "#0D0D12",
		surfaceElevated: "#13121A",
		surfaceInteractive: "#191724",
		glassFill: "rgba(13, 13, 18, 0.78)",
		glassFillElevated: "rgba(19, 18, 26, 0.84)",
		glassBorder: "rgba(255, 255, 255, 0.08)",
		glassBorderStrong: "rgba(255, 255, 255, 0.14)",
		glassHighlight: "rgba(255, 255, 255, 0.06)",
		primary: "#9333EA",
		primaryHover: "#A855F7",
		secondary: "#A855F7",
		lavender: "#C084FC",
		primaryMuted: "rgba(147, 51, 234, 0.14)",
		primaryBorder: "rgba(168, 85, 247, 0.36)",
		textPrimary: "#F8FAFC",
		textSecondary: "#A1A1AA",
		textMuted: "#71717A",
		success: "#10B981",
		successText: "#34D399",
		warning: "#F59E0B",
		warningText: "#FBBF24",
		error: "#F43F5E",
		errorText: "#FB7185",
		info: "#A855F7",
		infoText: "#C084FC"
	},
	typography: {
		displayFamily: "\"Manrope\", system-ui, sans-serif",
		sansFamily: "\"Plus Jakarta Sans\", system-ui, sans-serif",
		monoFamily: "\"JetBrains Mono\", ui-monospace, monospace",
		scale: {
			hero: "clamp(1.75rem, 2.6vw, 2.35rem)",
			section: "1.125rem",
			cardTitle: "0.9375rem",
			body: "0.875rem",
			caption: "0.75rem"
		}
	},
	spacing: {
		pageGutter: "1.25rem",
		sectionGap: "1.5rem",
		cardPadding: "1.25rem",
		compactCardPadding: "0.875rem",
		controlGap: "0.75rem"
	},
	radius: {
		sm: "0.5rem",
		md: "0.75rem",
		lg: "1rem",
		xl: "1.25rem",
		"2xl": "1.5rem",
		full: "9999px"
	},
	elevation: {
		flat: "none",
		card: "0 8px 32px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.05)",
		elevated: "0 16px 48px rgba(0, 0, 0, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.07)",
		drawer: "0 24px 64px rgba(0, 0, 0, 0.85), inset 1px 0 0 rgba(255, 255, 255, 0.06)"
	},
	blur: {
		nav: "14px",
		surface: "12px",
		modal: "18px"
	},
	iconSizes: {
		xs: 14,
		sm: 16,
		md: 18,
		lg: 22
	},
	motion: {
		fastMs: 160,
		normalMs: 220,
		easing: "cubic-bezier(0.16, 1, 0.3, 1)"
	}
};
var MATERIAL_YOU_SEEDS = [
	{
		id: "lavender",
		labelId: "Iris Glass",
		labelEn: "Iris Glass",
		primarySwatch: "#7C5CE6",
		containerSwatch: "#E8E2FF",
		tertiarySwatch: "#E7B8CC",
		surfaceDim: "#121216",
		surfaceDimLight: "#F4F3FA"
	},
	{
		id: "ocean",
		labelId: "Nordic Sky",
		labelEn: "Nordic Sky",
		primarySwatch: "#2563EB",
		containerSwatch: "#DCEBFF",
		tertiarySwatch: "#C4B8DE",
		surfaceDim: "#12151A",
		surfaceDimLight: "#F2F6FC"
	},
	{
		id: "sage",
		labelId: "Mineral Moss",
		labelEn: "Mineral Moss",
		primarySwatch: "#1B6E4A",
		containerSwatch: "#D7F0E4",
		tertiarySwatch: "#A7C4D2",
		surfaceDim: "#121614",
		surfaceDimLight: "#F1F7F4"
	},
	{
		id: "peach",
		labelId: "Warm Pearl",
		labelEn: "Warm Pearl",
		primarySwatch: "#C2552B",
		containerSwatch: "#FCE5DA",
		tertiarySwatch: "#D1C39B",
		surfaceDim: "#161413",
		surfaceDimLight: "#FAF4F0"
	},
	{
		id: "monochrome",
		labelId: "Studio Silver",
		labelEn: "Studio Silver",
		primarySwatch: "#272932",
		containerSwatch: "#E6E7EC",
		tertiarySwatch: "#B3B4BC",
		surfaceDim: "#131315",
		surfaceDimLight: "#F4F5F7"
	}
];
LIQUID_GLASS_TOKENS.typography, LIQUID_GLASS_TOKENS.spacing, LIQUID_GLASS_TOKENS.radius, LIQUID_GLASS_TOKENS.elevation, LIQUID_GLASS_TOKENS.iconSizes, LIQUID_GLASS_TOKENS.motion;
var CORE_TONE_CLASSES = {
	neutral: {
		surface: "bg-[var(--md-surface-container-high)]/85",
		border: "border-[var(--md-outline-variant)]",
		text: "text-[var(--md-on-surface-variant)]",
		icon: "text-[var(--md-on-surface-variant)]"
	},
	purple: {
		surface: "bg-[var(--md-secondary-container)]",
		border: "border-[var(--md-outline)]",
		text: "text-[var(--md-on-secondary-container)]",
		icon: "text-[var(--md-primary)]"
	},
	lavender: {
		surface: "bg-[var(--md-secondary-container)]",
		border: "border-[var(--md-outline)]",
		text: "text-[var(--md-primary)]",
		icon: "text-[var(--md-primary)]"
	},
	emerald: {
		surface: "bg-[#10B981]/10",
		border: "border-[#10B981]/35",
		text: "text-[var(--lg-success-text)]",
		icon: "text-[var(--lg-success-text)]"
	},
	cyan: {
		surface: "bg-[var(--md-secondary-container)]",
		border: "border-[var(--md-outline)]",
		text: "text-[var(--md-primary)]",
		icon: "text-[var(--md-primary)]"
	},
	warning: {
		surface: "bg-[#F59E0B]/10",
		border: "border-[#F59E0B]/35",
		text: "text-[var(--lg-warning-text)]",
		icon: "text-[var(--lg-warning-text)]"
	},
	error: {
		surface: "bg-[#F43F5E]/10",
		border: "border-[#F43F5E]/35",
		text: "text-[var(--lg-error-text)]",
		icon: "text-[var(--lg-error-text)]"
	}
};
// src/components/LiquidGlass.tsx
var import_jsx_runtime = require_jsx_runtime();
/**
* Computes which focusable element index should receive focus when Tab / Shift+Tab
* reaches the boundary of a modal or drawer focus trap. Returns null when the
* browser can perform normal sequential tab movement inside the container.
*/
function computeFocusTrapWrapIndex({ currentIndex, totalCount, shiftKey }) {
	if (totalCount <= 0) return null;
	if (currentIndex < 0) return shiftKey ? totalCount - 1 : 0;
	if (shiftKey && currentIndex === 0) return totalCount - 1;
	if (!shiftKey && currentIndex === totalCount - 1) return 0;
	return null;
}
var FOCUSABLE_SELECTOR = [
	"a[href]",
	"button:not([disabled])",
	"input:not([disabled]):not([type=\"hidden\"])",
	"select:not([disabled])",
	"textarea:not([disabled])",
	"[tabindex]:not([tabindex=\"-1\"])"
].join(", ");
var activeScrollLockCount = 0;
var savedBodyOverflow = "";
function acquireBodyScrollLock() {
	if (typeof document === "undefined") return () => void 0;
	if (activeScrollLockCount === 0) {
		savedBodyOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
	}
	activeScrollLockCount += 1;
	let released = false;
	return () => {
		if (released) return;
		released = true;
		activeScrollLockCount = Math.max(0, activeScrollLockCount - 1);
		if (activeScrollLockCount === 0) {
			document.body.style.overflow = savedBodyOverflow;
			savedBodyOverflow = "";
		}
	};
}
function getFocusableElements(container) {
	return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter((el) => !el.hasAttribute("disabled") && el.getAttribute("aria-hidden") !== "true");
}
function useDialogAccessibility({ open, onClose, containerRef, closeOnEscape = true, initialFocusRef }) {
	const onCloseRef = import_react.useRef(onClose);
	onCloseRef.current = onClose;
	import_react.useEffect(() => {
		if (!open || typeof window === "undefined" || typeof document === "undefined") return;
		const triggerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		const releaseScrollLock = acquireBodyScrollLock();
		const focusTimer = window.requestAnimationFrame(() => {
			const container = containerRef.current;
			if (!container) return;
			if (initialFocusRef?.current && container.contains(initialFocusRef.current)) {
				initialFocusRef.current.focus();
				return;
			}
			const focusables = getFocusableElements(container);
			if (focusables.length > 0) focusables[0].focus();
			else container.focus();
		});
		const onKeyDown = (e) => {
			if (e.key === "Escape" && closeOnEscape) {
				e.stopPropagation();
				onCloseRef.current();
				return;
			}
			if (e.key !== "Tab") return;
			const container = containerRef.current;
			if (!container) return;
			const focusables = getFocusableElements(container);
			if (focusables.length === 0) {
				e.preventDefault();
				container.focus();
				return;
			}
			const wrapIndex = computeFocusTrapWrapIndex({
				currentIndex: focusables.indexOf(document.activeElement),
				totalCount: focusables.length,
				shiftKey: e.shiftKey
			});
			if (wrapIndex !== null) {
				e.preventDefault();
				focusables[wrapIndex].focus();
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => {
			window.cancelAnimationFrame(focusTimer);
			window.removeEventListener("keydown", onKeyDown);
			releaseScrollLock();
			if (triggerEl && triggerEl.isConnected) triggerEl.focus();
		};
	}, [
		open,
		closeOnEscape,
		containerRef,
		initialFocusRef
	]);
}
// src/core/unicodeText.ts
/**
* Non-ICU-safe Unicode letter detection helper.
*
* Embedded Node.js builds compiled without full ICU data (such as
* `com.caoccao.javet:javet-node-android:6.0.4`) reject Unicode property
* escapes (`\p{L}`) at RegExp parse time with `Invalid property name in character class`.
*
* This module contains zero `/...u` Unicode property literals so script parsing never
* crashes on stripped V8/Node engines, and provides a tested Unicode character
* range + code-point fallback covering Latin, Indonesian/accented characters,
* Cyrillic, Greek, Arabic, Indic, Southeast Asian, East Asian, and stylized
* Unicode letters while rejecting numbers, whitespace, punctuation, and emojis.
*/
var BMP_UNICODE_LETTER_RE = /[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02C1\u02C6-\u02D1\u02E0-\u02E4\u02EC\u02EE\u0370-\u0374\u0376\u0377\u037A-\u037D\u037F\u0386\u0388-\u038A\u038C\u038E-\u03A1\u03A3-\u03F5\u03F7-\u0481\u048A-\u052F\u0531-\u0556\u0559\u0561-\u0587\u05D0-\u05EA\u05EF-\u05F2\u0620-\u064A\u066E\u066F\u0671-\u06D3\u06D5\u06E5\u06E6\u06EE\u06EF\u06FA-\u06FC\u06FF\u0904-\u0939\u093D\u0950\u0958-\u0961\u0971-\u0980\u0985-\u098C\u098F\u0990\u0993-\u09A8\u09AA-\u09B0\u09B2\u09B6-\u09B9\u09BD\u09CE\u09DC\u09DD\u09DF-\u09E1\u09F0\u09F1\u0A05-\u0A0A\u0A0F\u0A10\u0A13-\u0A28\u0A2A-\u0A30\u0A32\u0A33\u0A35\u0A36\u0A38\u0A39\u0A59-\u0A5C\u0A5E\u0A85-\u0A8D\u0A8F-\u0A91\u0A93-\u0AA8\u0AAA-\u0AB0\u0AB2\u0AB3\u0AB5-\u0AB9\u0ABD\u0AD0\u0AE0\u0AE1\u0B05-\u0B0C\u0B0F\u0B10\u0B13-\u0B28\u0B2A-\u0B30\u0B32\u0B33\u0B35-\u0B39\u0B3D\u0B5C\u0B5D\u0B5F-\u0B61\u0B71\u0B83\u0B85-\u0B8A\u0B8E-\u0B90\u0B92-\u0B95\u0B99\u0B9A\u0B9C\u0B9E\u0B9F\u0BA3\u0BA4\u0BA8-\u0BAA\u0BAE-\u0BB9\u0BD0\u0C05-\u0C0C\u0C0E-\u0C10\u0C12-\u0C28\u0C2A-\u0C39\u0C3D\u0C58-\u0C5A\u0C60\u0C61\u0C85-\u0C8C\u0C8E-\u0C90\u0C92-\u0CA8\u0CAA-\u0CB3\u0CB5-\u0CB9\u0CBD\u0CDE\u0CE0\u0CE1\u0D05-\u0D0C\u0D0E-\u0D10\u0D12-\u0D3A\u0D3D\u0D4E\u0D60\u0D61\u0D85-\u0D96\u0D9A-\u0DB1\u0DB3-\u0DBB\u0DBD\u0DC0-\u0DC6\u0E01-\u0E30\u0E32\u0E33\u0E40-\u0E46\u0E81\u0E82\u0E84\u0E87\u0E88\u0E8A\u0E8D\u0E94-\u0E97\u0E99-\u0E9F\u0EA1-\u0EA3\u0EA5\u0EA7\u0EAA\u0EAB\u0EAD-\u0EB0\u0EB2\u0EB3\u0EBD\u0EC0-\u0EC4\u0EC6\u0EDC-\u0EDF\u1000-\u102A\u103F\u1050-\u1055\u105A-\u105D\u1061\u1065\u1066\u106E-\u1070\u1075-\u1081\u108E\u10A0-\u10C5\u10D0-\u10FA\u10FC-\u1248\u124A-\u124D\u1250-\u1256\u1258\u125A-\u125D\u1260-\u1288\u128A-\u128D\u1290-\u12B0\u12B2-\u12B5\u12B8-\u12BE\u12C0\u12C2-\u12C5\u12C8-\u12D6\u12D8-\u1310\u1312-\u1315\u1318-\u135A\u1780-\u17B3\u17D7\u17DC\u1E00-\u1EFF\u1F00-\u1F15\u1F18-\u1F1D\u1F20-\u1F45\u1F48-\u1F4D\u1F50-\u1F57\u1F59\u1F5B\u1F5D\u1F5F-\u1F7D\u1F80-\u1FB4\u1FB6-\u1FBC\u1FBE\u1FC2-\u1FC4\u1FC6-\u1FCC\u1FD0-\u1FD3\u1FD6-\u1FDB\u1FE0-\u1FEC\u1FF2-\u1FF4\u1FF6-\u1FFC\u3041-\u3096\u309D-\u309F\u30A1-\u30FA\u30FC-\u30FF\u3105-\u312F\u3131-\u318E\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/;
var HIGH_SURROGATE_RE = /[\uD800-\uDBFF]/;
var probedNativeUnicodeLetterRegex;
function getNativeUnicodeLetterRegex() {
	if (probedNativeUnicodeLetterRegex !== void 0) return probedNativeUnicodeLetterRegex;
	try {
		probedNativeUnicodeLetterRegex = /* @__PURE__ */ new RegExp("[a-zA-Z\\p{L}]", "u");
	} catch {
		probedNativeUnicodeLetterRegex = null;
	}
	return probedNativeUnicodeLetterRegex;
}
function isAstralUnicodeLetterCodePoint(cp) {
	if (cp >= 119808 && cp <= 120779) return true;
	if (cp >= 125184 && cp <= 125251) return true;
	if (cp >= 131072 && cp <= 195103) return true;
	if (cp >= 196608 && cp <= 201551) return true;
	return false;
}
/**
* Pure non-ICU Unicode letter check (safe without Intl / Unicode property escapes).
*/
function containsUnicodeLetterFallback(input) {
	if (!input) return false;
	if (BMP_UNICODE_LETTER_RE.test(input)) return true;
	if (HIGH_SURROGATE_RE.test(input)) for (let i = 0; i < input.length; i += 1) {
		const cp = input.codePointAt(i);
		if (cp === void 0) continue;
		if (cp > 65535) {
			if (isAstralUnicodeLetterCodePoint(cp)) return true;
			i += 1;
		}
	}
	return false;
}
/**
* Returns true when `input` contains at least one ASCII or Unicode letter.
* Uses native `\p{L}` via lazy runtime feature detection when supported by the
* host JS engine, and seamlessly falls back to `containsUnicodeLetterFallback`
* on non-ICU runtimes (such as Javet Android).
*/
function containsUnicodeLetter(input) {
	if (!input) return false;
	const nativeRegex = getNativeUnicodeLetterRegex();
	if (nativeRegex) return nativeRegex.test(input);
	return containsUnicodeLetterFallback(input);
}
var KIND_DISPLAY_ORDER = [
	"IMAGE",
	"VIDEO",
	"AUDIO",
	"DOCUMENT",
	"OTHER"
];
function createDefaultContactsMediaUiState() {
	return {
		activeTab: "media",
		mediaSearch: "",
		mediaKind: "ALL",
		mediaSource: "ALL",
		mediaGroupMode: "DATE",
		mediaScrollTop: 0,
		contactsSearch: "",
		contactsGroup: "ALL",
		contactsLetter: "",
		contactsGroupMode: "LETTER",
		contactsScrollTop: 0
	};
}
var persistedUiByBot = /* @__PURE__ */ new Map();
function getPersistedContactsMediaState(botId) {
	const key = (botId || "default").trim() || "default";
	const existing = persistedUiByBot.get(key);
	if (existing) return { ...existing };
	return createDefaultContactsMediaUiState();
}
function savePersistedContactsMediaState(botId, patch) {
	const key = (botId || "default").trim() || "default";
	const next = {
		...getPersistedContactsMediaState(key),
		...patch
	};
	persistedUiByBot.set(key, next);
	return next;
}
function isSafeMediaUrl(url) {
	if (typeof url !== "string") return false;
	const trimmed = url.trim();
	if (!trimmed) return false;
	if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
	try {
		const parsed = new URL(trimmed);
		return parsed.protocol === "http:" || parsed.protocol === "https:";
	} catch {
		return false;
	}
}
function normalizeDigitsOnly(raw) {
	if (typeof raw !== "string") return "";
	return raw.replace(/\D+/g, "");
}
function normalizeContactRecord(raw, fallbackIndex = 0) {
	if (!raw || typeof raw !== "object") return null;
	const rec = raw;
	const rawJid = typeof rec.jid === "string" ? rec.jid.trim() : "";
	const jidDigits = normalizeDigitsOnly((rawJid.split("@")[0] ?? "").split(":")[0] ?? "");
	const phoneNumber = normalizeDigitsOnly(rec.phoneNumber) || jidDigits;
	const jid = rawJid || (phoneNumber ? `${phoneNumber}@s.whatsapp.net` : `unknown-${fallbackIndex}`);
	if (!jid || !phoneNumber && !rawJid) return null;
	const notify = typeof rec.notify === "string" && rec.notify.trim() ? rec.notify.trim() : void 0;
	const name = (typeof rec.name === "string" ? rec.name.trim() : "") || notify || phoneNumber || jid;
	const lastSyncedAtMs = typeof rec.lastSyncedAtMs === "number" && Number.isFinite(rec.lastSyncedAtMs) ? rec.lastSyncedAtMs : 0;
	return {
		jid,
		phoneNumber: phoneNumber || rawJid,
		name,
		notify,
		lastSyncedAtMs
	};
}
function normalizeMediaKindValue(rawKind, rawMime) {
	const k = typeof rawKind === "string" ? rawKind.trim().toUpperCase() : "";
	if (k === "IMAGE" || k === "VIDEO" || k === "AUDIO" || k === "DOCUMENT" || k === "OTHER") return k;
	const mime = typeof rawMime === "string" ? rawMime.trim().toLowerCase() : "";
	if (mime.startsWith("image/")) return "IMAGE";
	if (mime.startsWith("video/")) return "VIDEO";
	if (mime.startsWith("audio/")) return "AUDIO";
	if (mime.startsWith("application/pdf") || mime.startsWith("application/msword") || mime.startsWith("application/vnd.") || mime.startsWith("text/")) return "DOCUMENT";
	return "OTHER";
}
function normalizeMediaRecord(raw) {
	if (!raw || typeof raw !== "object") return null;
	const rec = raw;
	const id = typeof rec.id === "string" ? rec.id.trim() : "";
	if (!id) return null;
	const mimeType = typeof rec.mimeType === "string" && rec.mimeType.trim() ? rec.mimeType.trim() : "application/octet-stream";
	const kind = normalizeMediaKindValue(rec.kind, mimeType);
	const source = (typeof rec.source === "string" ? rec.source.trim().toUpperCase() : "") === "VIEW_ONCE" ? "VIEW_ONCE" : "STATUS_STORY";
	const senderJid = typeof rec.senderJid === "string" ? rec.senderJid.trim() : "";
	return {
		id,
		senderJid,
		senderName: typeof rec.senderName === "string" && rec.senderName.trim() ? rec.senderName.trim() : normalizeDigitsOnly(senderJid.split("@")[0] ?? "") || "Unknown",
		kind,
		source,
		fileName: typeof rec.fileName === "string" && rec.fileName.trim() ? rec.fileName.trim() : `${id}.bin`,
		mimeType,
		sizeLabel: typeof rec.sizeLabel === "string" && rec.sizeLabel.trim() ? rec.sizeLabel.trim() : "—",
		caption: typeof rec.caption === "string" && rec.caption.trim() ? rec.caption.trim() : void 0,
		capturedAtMs: typeof rec.capturedAtMs === "number" && Number.isFinite(rec.capturedAtMs) && rec.capturedAtMs > 0 ? rec.capturedAtMs : 0,
		originalTimestampMs: typeof rec.originalTimestampMs === "number" && Number.isFinite(rec.originalTimestampMs) && rec.originalTimestampMs > 0 ? rec.originalTimestampMs : null,
		localRelativePath: typeof rec.localRelativePath === "string" ? rec.localRelativePath : "",
		forwardedToOwner: Boolean(rec.forwardedToOwner)
	};
}
function isNamedContact(contact) {
	const name = typeof contact.name === "string" ? contact.name.trim() : "";
	if (!name) return false;
	const digitsName = name.replace(/\D+/g, "");
	const phoneDigits = (contact.phoneNumber ?? "").replace(/\D+/g, "");
	const hasLetter = containsUnicodeLetter(name);
	if (digitsName && phoneDigits && digitsName === phoneDigits && !hasLetter) return false;
	return hasLetter || name !== phoneDigits;
}
function getContactInitialLetter(contact) {
	const raw = typeof contact.name === "string" ? contact.name.trim() : "";
	if (!raw) return "#";
	const first = raw.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim().charAt(0).toUpperCase();
	return first >= "A" && first <= "Z" ? first : "#";
}
function getContactAvatarInitials(contact) {
	const name = typeof contact.name === "string" ? contact.name.trim() : "";
	if (name && containsUnicodeLetter(name)) {
		const parts = name.split(/\s+/).filter(Boolean);
		if (parts.length >= 2) return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
		return name.slice(0, 2).toUpperCase();
	}
	const digits = normalizeDigitsOnly(contact.phoneNumber);
	return digits ? digits.slice(-2) : "??";
}
function mergeUniqueByKey(existing, incoming, keyFn) {
	const result = [];
	const seen = /* @__PURE__ */ new Map();
	for (const item of existing) {
		const key = keyFn(item);
		if (!key) continue;
		if (!seen.has(key)) {
			seen.set(key, result.length);
			result.push(item);
		}
	}
	for (const item of incoming) {
		const key = keyFn(item);
		if (!key) continue;
		const idx = seen.get(key);
		if (idx === void 0) {
			seen.set(key, result.length);
			result.push(item);
		} else result[idx] = item;
	}
	return result;
}
function getMediaKindLabel(kind, lang) {
	const upper = String(kind ?? "").toUpperCase();
	if (upper === "IMAGE") return lang === "id" ? "Gambar" : "Images";
	if (upper === "VIDEO") return lang === "id" ? "Video" : "Videos";
	if (upper === "AUDIO") return lang === "id" ? "Audio" : "Audio";
	if (upper === "DOCUMENT") return lang === "id" ? "Dokumen" : "Documents";
	if (upper === "ALL") return lang === "id" ? "Semua" : "All";
	return lang === "id" ? "Lainnya" : "Other";
}
function groupMediaByDate(items, lang, nowMs = Date.now()) {
	const now = new Date(nowMs);
	const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
	const startOfYesterday = startOfToday - 864e5;
	const startOfWeek = startOfToday - 5184e5;
	const locale = lang === "id" ? "id-ID" : "en-US";
	const buckets = /* @__PURE__ */ new Map();
	for (const item of items) {
		const ts = item.capturedAtMs || item.originalTimestampMs || 0;
		let key;
		let label;
		if (!Number.isFinite(ts) || ts <= 0) {
			key = "unknown-date";
			label = lang === "id" ? "Tanpa Tanggal" : "Undated";
		} else if (ts >= startOfToday) {
			key = "today";
			label = lang === "id" ? "Hari Ini" : "Today";
		} else if (ts >= startOfYesterday) {
			key = "yesterday";
			label = lang === "id" ? "Kemarin" : "Yesterday";
		} else if (ts >= startOfWeek) {
			key = "this-week";
			label = lang === "id" ? "7 Hari Terakhir" : "Last 7 Days";
		} else {
			const d = new Date(ts);
			key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
			try {
				label = new Intl.DateTimeFormat(locale, {
					month: "long",
					year: "numeric"
				}).format(d);
			} catch {
				label = key;
			}
		}
		const existing = buckets.get(key);
		if (existing) existing.items.push(item);
		else buckets.set(key, {
			key,
			label,
			items: [item]
		});
	}
	return Array.from(buckets.values());
}
function groupMediaByKind(items, lang) {
	const buckets = /* @__PURE__ */ new Map();
	for (const item of items) {
		const k = item.kind;
		const arr = buckets.get(k);
		if (arr) arr.push(item);
		else buckets.set(k, [item]);
	}
	const sections = [];
	for (const k of KIND_DISPLAY_ORDER) {
		const arr = buckets.get(k);
		if (arr && arr.length > 0) sections.push({
			key: k,
			label: getMediaKindLabel(k, lang),
			items: arr
		});
	}
	return sections;
}
function groupContactsByMode(items, mode, lang) {
	if (items.length === 0) return [];
	if (mode === "FLAT") return [{
		key: "all",
		label: lang === "id" ? "Semua Kontak" : "All Contacts",
		items: [...items]
	}];
	if (mode === "SAVED_STATUS") {
		const named = [];
		const unnamed = [];
		for (const c of items) if (isNamedContact(c)) named.push(c);
		else unnamed.push(c);
		const sections = [];
		if (named.length > 0) sections.push({
			key: "NAMED",
			label: lang === "id" ? "Tersimpan (Bernama)" : "Saved (Named)",
			items: named
		});
		if (unnamed.length > 0) sections.push({
			key: "UNNAMED",
			label: lang === "id" ? "Tanpa Nama (Nomor)" : "Unnamed (Number Only)",
			items: unnamed
		});
		return sections;
	}
	const buckets = /* @__PURE__ */ new Map();
	for (const c of items) {
		const letter = getContactInitialLetter(c);
		const arr = buckets.get(letter);
		if (arr) arr.push(c);
		else buckets.set(letter, [c]);
	}
	return Array.from(buckets.entries()).sort(([a], [b]) => {
		if (a === "#") return 1;
		if (b === "#") return -1;
		return a.localeCompare(b);
	}).map(([letter, groupItems]) => ({
		key: `letter-${letter}`,
		label: letter,
		items: groupItems
	}));
}
function paginateAndFilterContacts(rawContacts, query = {}, lists) {
	const normalized = [];
	const seenJids = /* @__PURE__ */ new Set();
	for (let i = 0; i < rawContacts.length; i += 1) {
		const clean = normalizeContactRecord(rawContacts[i], i);
		if (clean && !seenJids.has(clean.jid)) {
			seenJids.add(clean.jid);
			normalized.push(clean);
		}
	}
	normalized.sort((a, b) => {
		const cmp = a.name.localeCompare(b.name, void 0, { sensitivity: "base" });
		if (cmp !== 0) return cmp;
		const exact = a.name.localeCompare(b.name);
		if (exact !== 0) return exact;
		return a.jid.localeCompare(b.jid);
	});
	const blackSet = new Set((lists?.blackList ?? []).map(normalizeDigitsOnly).filter(Boolean));
	const whiteSet = new Set((lists?.whiteList ?? []).map(normalizeDigitsOnly).filter(Boolean));
	const prioritySet = new Set((lists?.priorityNumbers ?? []).map(normalizeDigitsOnly).filter(Boolean));
	let namedCount = 0;
	let unnamedCount = 0;
	let priorityCount = 0;
	let whitelistCount = 0;
	let blacklistCount = 0;
	const letterMap = /* @__PURE__ */ new Map();
	for (const c of normalized) {
		if (isNamedContact(c)) namedCount += 1;
		else unnamedCount += 1;
		if (prioritySet.has(c.phoneNumber)) priorityCount += 1;
		if (whiteSet.has(c.phoneNumber)) whitelistCount += 1;
		if (blackSet.has(c.phoneNumber)) blacklistCount += 1;
		const l = getContactInitialLetter(c);
		letterMap.set(l, (letterMap.get(l) ?? 0) + 1);
	}
	const letters = Array.from(letterMap.entries()).sort(([a], [b]) => {
		if (a === "#") return 1;
		if (b === "#") return -1;
		return a.localeCompare(b);
	}).map(([letter, count]) => ({
		letter,
		count
	}));
	const rawLimit = Number(query.limit);
	const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 40;
	const rawOffset = Number(query.offset);
	const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
	const q = String(query.q ?? "").trim().toLowerCase().slice(0, 120);
	const group = query.group ?? "ALL";
	const letter = String(query.letter ?? "").trim().toUpperCase();
	const filtered = normalized.filter((c) => {
		if (group === "NAMED" && !isNamedContact(c)) return false;
		if (group === "UNNAMED" && isNamedContact(c)) return false;
		if (group === "PRIORITY" && !prioritySet.has(c.phoneNumber)) return false;
		if (group === "WHITELIST" && !whiteSet.has(c.phoneNumber)) return false;
		if (group === "BLACKLIST" && !blackSet.has(c.phoneNumber)) return false;
		if (letter && getContactInitialLetter(c) !== letter) return false;
		if (q) {
			if (!(c.name.toLowerCase().includes(q) || c.phoneNumber.toLowerCase().includes(q) || c.jid.toLowerCase().includes(q) || typeof c.notify === "string" && c.notify.toLowerCase().includes(q))) return false;
		}
		return true;
	});
	const items = filtered.slice(offset, offset + limit);
	const nextOffset = offset + items.length < filtered.length ? offset + items.length : null;
	return {
		items,
		total: normalized.length,
		filteredTotal: filtered.length,
		limit,
		offset,
		hasMore: nextOffset !== null,
		nextOffset,
		counts: {
			all: normalized.length,
			named: namedCount,
			unnamed: unnamedCount,
			priority: priorityCount,
			whitelist: whitelistCount,
			blacklist: blacklistCount
		},
		letters
	};
}
function paginateAndFilterMedia(rawMedia, query = {}) {
	const normalized = [];
	const seenIds = /* @__PURE__ */ new Set();
	for (const raw of rawMedia) {
		const clean = normalizeMediaRecord(raw);
		if (clean && !seenIds.has(clean.id)) {
			seenIds.add(clean.id);
			normalized.push(clean);
		}
	}
	normalized.sort((a, b) => {
		if (b.capturedAtMs !== a.capturedAtMs) return b.capturedAtMs - a.capturedAtMs;
		return a.id.localeCompare(b.id);
	});
	const kindCounts = {};
	const sourceCounts = {};
	for (const m of normalized) {
		kindCounts[m.kind] = (kindCounts[m.kind] ?? 0) + 1;
		sourceCounts[m.source] = (sourceCounts[m.source] ?? 0) + 1;
	}
	const availableKinds = KIND_DISPLAY_ORDER.filter((k) => (kindCounts[k] ?? 0) > 0);
	const rawLimit = Number(query.limit);
	const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 30;
	const rawOffset = Number(query.offset);
	const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
	const q = String(query.q ?? "").trim().toLowerCase().slice(0, 120);
	const kind = String(query.kind ?? "ALL").trim().toUpperCase();
	const source = String(query.source ?? "ALL").trim().toUpperCase();
	const filtered = normalized.filter((m) => {
		if (kind !== "ALL" && m.kind !== kind) return false;
		if (source !== "ALL" && m.source !== source) return false;
		if (q) {
			if (!(m.fileName.toLowerCase().includes(q) || m.senderName.toLowerCase().includes(q) || m.senderJid.toLowerCase().includes(q) || m.mimeType.toLowerCase().includes(q) || m.kind.toLowerCase().includes(q) || m.source.toLowerCase().includes(q) || typeof m.caption === "string" && m.caption.toLowerCase().includes(q))) return false;
		}
		return true;
	});
	const items = filtered.slice(offset, offset + limit);
	const nextOffset = offset + items.length < filtered.length ? offset + items.length : null;
	return {
		items,
		total: normalized.length,
		filteredTotal: filtered.length,
		limit,
		offset,
		hasMore: nextOffset !== null,
		nextOffset,
		kindCounts,
		availableKinds,
		sourceCounts
	};
}
function isAbortError(err) {
	if (!err || typeof err !== "object") return false;
	return err.name === "AbortError";
}
function formatFriendlyFetchError(err, lang) {
	if (err instanceof Error) {
		const msg = err.message.trim();
		if (/timeout|timed out|waktu habis/i.test(msg)) return lang === "id" ? "Permintaan ke server melebihi batas waktu. Periksa koneksi lalu coba lagi." : "Server request timed out. Check connection and retry.";
		if (/failed to fetch|networkerror|load failed/i.test(msg)) return lang === "id" ? "Tidak dapat terhubung ke runtime bot. Pastikan layanan aktif lalu coba lagi." : "Unable to reach bot runtime. Ensure the service is running and retry.";
		if (msg) return msg.slice(0, 200);
	}
	return lang === "id" ? "Gagal memuat data. Silakan coba lagi." : "Failed to load data. Please try again.";
}
/**
* Race-safe paged request coordinator:
* - Cancels superseded in-flight requests via AbortController
* - Ignores stale late responses when query/tab switches mid-flight
* - Prevents duplicate fetches of already-loaded offsets for the same query key
* - Deduplicates appended items using keyFn
*/
var PagedLoaderController = class {
	constructor(keyFn, onStateChange) {
		this.seq = 0;
		this.activeAbort = null;
		this.activeKey = "";
		this.inFlightOffsets = /* @__PURE__ */ new Set();
		this.loadedOffsets = /* @__PURE__ */ new Set();
		this.keyFn = keyFn;
		this.onStateChange = onStateChange;
		this.state = {
			items: [],
			meta: null,
			loadingInitial: false,
			loadingMore: false,
			error: null,
			hasMore: false,
			nextOffset: null,
			loadedOffsets: [],
			requestKey: ""
		};
	}
	getState() {
		return this.state;
	}
	emit(patch) {
		this.state = {
			...this.state,
			...patch
		};
		this.onStateChange(this.state);
	}
	cancel() {
		this.seq += 1;
		if (this.activeAbort) {
			const cancelErr = /* @__PURE__ */ new Error("Permintaan halaman kontak/media dibatalkan oleh pengguna atau perubahan filter.");
			cancelErr.name = "AbortError";
			this.activeAbort.abort(cancelErr);
			this.activeAbort = null;
		}
		this.inFlightOffsets.clear();
	}
	async loadInitial(requestKey, fetcher, options) {
		if (!options?.force && this.activeKey === requestKey && this.loadedOffsets.has(0) && !this.state.error) return false;
		this.cancel();
		const mySeq = this.seq;
		this.activeKey = requestKey;
		this.loadedOffsets.clear();
		this.inFlightOffsets.add(0);
		const controller = new AbortController();
		this.activeAbort = controller;
		let timedOut = false;
		const timeoutMs = options?.timeoutMs ?? 15e3;
		const timer = timeoutMs > 0 ? setTimeout(() => {
			timedOut = true;
			const timeoutErr = /* @__PURE__ */ new Error(`Permintaan halaman awal melebihi batas waktu (${timeoutMs}ms).`);
			timeoutErr.name = "TimeoutError";
			controller.abort(timeoutErr);
		}, timeoutMs) : null;
		this.emit({
			requestKey,
			loadingInitial: true,
			loadingMore: false,
			error: null
		});
		try {
			const res = await fetcher(0, controller.signal);
			if (mySeq !== this.seq || this.activeKey !== requestKey) return false;
			const deduped = mergeUniqueByKey([], res.items, this.keyFn);
			this.loadedOffsets.add(0);
			this.inFlightOffsets.delete(0);
			this.emit({
				items: deduped,
				meta: res.meta,
				loadingInitial: false,
				loadingMore: false,
				error: null,
				hasMore: res.hasMore,
				nextOffset: res.nextOffset,
				loadedOffsets: Array.from(this.loadedOffsets)
			});
			return true;
		} catch (err) {
			if (mySeq !== this.seq || this.activeKey !== requestKey) return false;
			this.inFlightOffsets.delete(0);
			if (!timedOut && isAbortError(err)) {
				this.emit({
					loadingInitial: false,
					loadingMore: false
				});
				return false;
			}
			const friendly = timedOut ? formatFriendlyFetchError(/* @__PURE__ */ new Error("timeout"), options?.lang ?? "id") : formatFriendlyFetchError(err, options?.lang ?? "id");
			this.emit({
				loadingInitial: false,
				loadingMore: false,
				error: friendly
			});
			return false;
		} finally {
			if (timer) clearTimeout(timer);
			if (this.activeAbort === controller) this.activeAbort = null;
		}
	}
	async loadNextPage(requestKey, fetcher, options) {
		if (this.activeKey !== requestKey) return false;
		if (this.state.loadingInitial || this.state.loadingMore) return false;
		if (!this.state.hasMore || this.state.nextOffset === null) return false;
		const targetOffset = this.state.nextOffset;
		if (this.loadedOffsets.has(targetOffset) || this.inFlightOffsets.has(targetOffset)) return false;
		const mySeq = this.seq;
		this.inFlightOffsets.add(targetOffset);
		const controller = new AbortController();
		this.activeAbort = controller;
		let timedOut = false;
		const timeoutMs = options?.timeoutMs ?? 15e3;
		const timer = timeoutMs > 0 ? setTimeout(() => {
			timedOut = true;
			const timeoutErr = /* @__PURE__ */ new Error(`Permintaan halaman lanjutan melebihi batas waktu (${timeoutMs}ms).`);
			timeoutErr.name = "TimeoutError";
			controller.abort(timeoutErr);
		}, timeoutMs) : null;
		this.emit({
			loadingMore: true,
			error: null
		});
		try {
			const res = await fetcher(targetOffset, controller.signal);
			if (mySeq !== this.seq || this.activeKey !== requestKey) return false;
			this.loadedOffsets.add(targetOffset);
			this.inFlightOffsets.delete(targetOffset);
			const merged = mergeUniqueByKey(this.state.items, res.items, this.keyFn);
			this.emit({
				items: merged,
				meta: res.meta,
				loadingMore: false,
				error: null,
				hasMore: res.hasMore,
				nextOffset: res.nextOffset,
				loadedOffsets: Array.from(this.loadedOffsets)
			});
			return true;
		} catch (err) {
			if (mySeq !== this.seq || this.activeKey !== requestKey) return false;
			this.inFlightOffsets.delete(targetOffset);
			if (!timedOut && isAbortError(err)) {
				this.emit({ loadingMore: false });
				return false;
			}
			const friendly = timedOut ? formatFriendlyFetchError(/* @__PURE__ */ new Error("timeout"), options?.lang ?? "id") : formatFriendlyFetchError(err, options?.lang ?? "id");
			this.emit({
				loadingMore: false,
				error: friendly
			});
			return false;
		} finally {
			if (timer) clearTimeout(timer);
			if (this.activeAbort === controller) this.activeAbort = null;
		}
	}
};
// src/core/reliabilityBridge.ts
var PREVIEW_RELIABILITY_STORAGE_KEY = "cuyara_core_preview_reliability_setup_v1";
function detectOemDiagnosticProfile(manufacturer, brand = "") {
	const vendor = `${manufacturer} ${brand}`.toLowerCase();
	if (vendor.includes("xiaomi") || vendor.includes("redmi") || vendor.includes("poco")) return {
		key: "xiaomi",
		displayLabel: "Xiaomi / Redmi / POCO (MIUI · HyperOS)",
		autoStartIntent: "com.miui.securitycenter/.permcenter.autostart.AutoStartManagementActivity",
		batteryIntent: "com.miui.powerkeeper/.ui.HiddenAppsConfigActivity",
		requiresAggressiveOemAction: true,
		guideStepsId: [
			"Buka Setelan Mulai Otomatis lalu aktifkan sakelar untuk CUYARA Core.",
			"Buka Setelan Baterai OEM (MIUI/HyperOS) dan pilih \"Tidak ada pembatasan\" (No restrictions).",
			"Kunci kartu CUYARA Core dengan ikon gembok di layar Recent Apps agar MIUI tidak menutup Foreground Service."
		],
		guideStepsEn: [
			"Open Auto-Start settings and enable the toggle for CUYARA Core.",
			"Open OEM Battery Saver (MIUI/HyperOS) and choose \"No restrictions\".",
			"Lock the CUYARA Core card in Recent Apps so MIUI does not kill the Foreground Service."
		]
	};
	if (vendor.includes("oppo") || vendor.includes("realme") || vendor.includes("oneplus")) return {
		key: "oppo",
		displayLabel: "OPPO / Realme / OnePlus (ColorOS · OxygenOS)",
		autoStartIntent: "com.coloros.safecenter/.permission.startup.StartupAppListActivity",
		batteryIntent: "android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
		requiresAggressiveOemAction: true,
		guideStepsId: ["Aktifkan \"Izinkan peluncuran otomatis\" (Auto-launch) pada Pengelola Aplikasi ColorOS.", "Pada Info Aplikasi → Penggunaan Baterai, aktifkan \"Izinkan aktivitas latar belakang\"."],
		guideStepsEn: ["Enable \"Allow auto-launch\" inside ColorOS App Management.", "Under App Info → Battery Usage, enable \"Allow background activity\"."]
	};
	if (vendor.includes("vivo") || vendor.includes("iqoo")) return {
		key: "vivo",
		displayLabel: "Vivo / iQOO (FuntouchOS · OriginOS)",
		autoStartIntent: "com.iqoo.secure/.ui.phoneoptimize.BgStartUpManager",
		batteryIntent: "android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
		requiresAggressiveOemAction: true,
		guideStepsId: ["Buka iManager → Manajemen Aplikasi → Mulai Otomatis dan aktifkan CUYARA Core.", "Setel konsumsi daya latar belakang ke \"Konsumsi daya latar belakang tinggi\"."],
		guideStepsEn: ["Open iManager → App Management → Autostart and enable CUYARA Core.", "Set background power consumption to \"High background power usage\"."]
	};
	if (vendor.includes("huawei") || vendor.includes("honor")) return {
		key: "huawei",
		displayLabel: "Huawei / Honor (EMUI · HarmonyOS)",
		autoStartIntent: "com.huawei.systemmanager/.startupmgr.ui.StartupNormalAppListActivity",
		batteryIntent: "android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
		requiresAggressiveOemAction: true,
		guideStepsId: ["Buka Peluncuran Aplikasi (App Launch), ubah dari Otomatis menjadi \"Kelola secara manual\".", "Aktifkan ketiga sakelar: Peluncuran otomatis, Peluncuran sekunder, dan Jalankan di latar belakang."],
		guideStepsEn: ["Open App Launch, switch from Automatic to \"Manage manually\".", "Enable all three toggles: Auto-launch, Secondary launch, and Run in background."]
	};
	if (vendor.includes("asus")) return {
		key: "asus",
		displayLabel: "Asus (Mobile Manager)",
		autoStartIntent: "com.asus.mobilemanager/.autostart.AutoStartActivity",
		batteryIntent: "android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
		requiresAggressiveOemAction: true,
		guideStepsId: ["Buka Mobile Manager → Auto-start Manager lalu izinkan CUYARA Core."],
		guideStepsEn: ["Open Mobile Manager → Auto-start Manager and allow CUYARA Core."]
	};
	if (vendor.includes("samsung")) return {
		key: "samsung",
		displayLabel: "Samsung (One UI · Device Care)",
		autoStartIntent: "com.samsung.android.lool / android.settings.APPLICATION_DETAILS_SETTINGS",
		batteryIntent: "android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
		requiresAggressiveOemAction: true,
		guideStepsId: ["Buka Info Aplikasi → Baterai lalu pilih \"Tidak dibatasi\" (Unrestricted).", "Pastikan CUYARA Core tidak masuk daftar \"Sleeping apps\" di Device Care."],
		guideStepsEn: ["Open App Info → Battery and select \"Unrestricted\".", "Verify CUYARA Core is not listed under \"Sleeping apps\" in Device Care."]
	};
	return {
		key: "generic",
		displayLabel: "Standard Android (AOSP)",
		autoStartIntent: "android.settings.APPLICATION_DETAILS_SETTINGS",
		batteryIntent: "android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
		requiresAggressiveOemAction: false,
		guideStepsId: ["Matikan optimasi baterai Android (pilih Unrestricted) dan pastikan notifikasi Foreground Service aktif."],
		guideStepsEn: ["Disable Android battery optimization (Unrestricted) and keep Foreground Service notifications active."]
	};
}
function computeAllRequiredReady(status) {
	return Boolean(status.notificationsEnabled && status.batteryOptimizationIgnored && status.autostartConfirmedByUser);
}
function shouldShowMandatorySetupGate(status) {
	if (status.isNativeAndroid) return !status.setupCompleted || !status.allRequiredReady;
	return !status.setupCompleted;
}
function createDefaultPreviewStatus() {
	const profile = detectOemDiagnosticProfile("Browser Preview");
	return {
		isNativeAndroid: false,
		manufacturer: "Browser Preview",
		brand: "Web Simulator",
		model: "Web Simulator",
		androidSdk: 33,
		oemProfileKey: profile.key,
		oemDisplayLabel: profile.displayLabel,
		recommendedAutoStartIntent: profile.autoStartIntent,
		recommendedBatteryIntent: profile.batteryIntent,
		notificationsEnabled: false,
		batteryOptimizationIgnored: false,
		autoRevokeWhitelisted: false,
		autostartCanBeReadBySystem: false,
		autoRevokeSupportedByApi: false,
		checkStates: {
			autostart: "INACTIVE",
			notifications: "UNVERIFIABLE",
			batteryOptimization: "UNVERIFIABLE",
			autoRevoke: "UNVERIFIABLE"
		},
		hasOemAutostartScreen: true,
		autostartConfirmedByUser: false,
		locationPermissionGranted: false,
		locationOptInEnabled: false,
		deviceLocationLabel: "Lokasi tidak tersedia",
		allRequiredReady: false,
		setupCompleted: false
	};
}
function normalizeCheckState(rawState, fallback) {
	if (rawState === "ACTIVE" || rawState === "INACTIVE" || rawState === "UNVERIFIABLE") return rawState;
	return fallback;
}
function normalizeReliabilityStatus(raw, fallbackIsNative) {
	const base = createDefaultPreviewStatus();
	const isNativeAndroid = typeof raw?.isNativeAndroid === "boolean" ? raw.isNativeAndroid : fallbackIsNative;
	const manufacturer = typeof raw?.manufacturer === "string" && raw.manufacturer.trim() ? raw.manufacturer : base.manufacturer;
	const brand = typeof raw?.brand === "string" ? raw.brand : "";
	const detectedProfile = detectOemDiagnosticProfile(manufacturer, brand);
	const androidSdk = typeof raw?.androidSdk === "number" && Number.isFinite(raw.androidSdk) ? raw.androidSdk : base.androidSdk;
	const autoRevokeSupportedByApi = isNativeAndroid ? typeof raw?.autoRevokeSupportedByApi === "boolean" ? raw.autoRevokeSupportedByApi : androidSdk >= 30 : false;
	const autostartConfirmedByUser = Boolean(raw?.autostartConfirmedByUser);
	const rawCheckStates = raw?.checkStates;
	const autostartState = autostartConfirmedByUser ? "ACTIVE" : "INACTIVE";
	const notificationsState = isNativeAndroid ? normalizeCheckState(rawCheckStates?.notifications, typeof raw?.notificationsEnabled === "boolean" ? raw.notificationsEnabled ? "ACTIVE" : "INACTIVE" : "UNVERIFIABLE") : raw?.notificationsEnabled ? "ACTIVE" : normalizeCheckState(rawCheckStates?.notifications, "UNVERIFIABLE");
	const batteryState = isNativeAndroid ? normalizeCheckState(rawCheckStates?.batteryOptimization, typeof raw?.batteryOptimizationIgnored === "boolean" ? raw.batteryOptimizationIgnored ? "ACTIVE" : "INACTIVE" : "UNVERIFIABLE") : raw?.batteryOptimizationIgnored ? "ACTIVE" : normalizeCheckState(rawCheckStates?.batteryOptimization, "UNVERIFIABLE");
	const autoRevokeState = isNativeAndroid ? !autoRevokeSupportedByApi ? "UNVERIFIABLE" : normalizeCheckState(rawCheckStates?.autoRevoke, typeof raw?.autoRevokeWhitelisted === "boolean" ? raw.autoRevokeWhitelisted ? "ACTIVE" : "INACTIVE" : "UNVERIFIABLE") : raw?.autoRevokeWhitelisted ? "ACTIVE" : normalizeCheckState(rawCheckStates?.autoRevoke, "UNVERIFIABLE");
	const notificationsEnabled = notificationsState === "ACTIVE" && Boolean(raw?.notificationsEnabled ?? true);
	const batteryOptimizationIgnored = batteryState === "ACTIVE" && Boolean(raw?.batteryOptimizationIgnored ?? true);
	const autoRevokeWhitelisted = autoRevokeState === "ACTIVE" && Boolean(raw?.autoRevokeWhitelisted ?? true);
	const allRequiredReady = computeAllRequiredReady({
		notificationsEnabled,
		batteryOptimizationIgnored,
		autostartConfirmedByUser
	});
	return {
		isNativeAndroid,
		manufacturer,
		brand: brand || base.brand,
		model: typeof raw?.model === "string" ? raw.model : base.model,
		androidSdk,
		oemProfileKey: raw?.oemProfileKey ?? detectedProfile.key,
		oemDisplayLabel: typeof raw?.oemDisplayLabel === "string" && raw.oemDisplayLabel.trim() ? raw.oemDisplayLabel : detectedProfile.displayLabel,
		recommendedAutoStartIntent: typeof raw?.recommendedAutoStartIntent === "string" && raw.recommendedAutoStartIntent.trim() ? raw.recommendedAutoStartIntent : detectedProfile.autoStartIntent,
		recommendedBatteryIntent: typeof raw?.recommendedBatteryIntent === "string" && raw.recommendedBatteryIntent.trim() ? raw.recommendedBatteryIntent : detectedProfile.batteryIntent,
		notificationsEnabled,
		batteryOptimizationIgnored,
		autoRevokeWhitelisted,
		autostartCanBeReadBySystem: false,
		autoRevokeSupportedByApi,
		checkStates: {
			autostart: autostartState,
			notifications: notificationsState,
			batteryOptimization: batteryState,
			autoRevoke: autoRevokeState
		},
		hasOemAutostartScreen: typeof raw?.hasOemAutostartScreen === "boolean" ? raw.hasOemAutostartScreen : isNativeAndroid ? detectedProfile.requiresAggressiveOemAction : true,
		autostartConfirmedByUser,
		locationPermissionGranted: Boolean(raw?.locationPermissionGranted),
		locationOptInEnabled: Boolean(raw?.locationOptInEnabled),
		deviceLocationLabel: typeof raw?.deviceLocationLabel === "string" && raw.deviceLocationLabel.trim() ? raw.deviceLocationLabel.trim() : "Lokasi tidak tersedia",
		allRequiredReady,
		setupCompleted: Boolean(raw?.setupCompleted) && allRequiredReady
	};
}
function readPreviewStatusFromStorage() {
	const fallback = createDefaultPreviewStatus();
	if (typeof window === "undefined" || !window.localStorage) return fallback;
	try {
		const raw = window.localStorage.getItem(PREVIEW_RELIABILITY_STORAGE_KEY);
		if (!raw) return fallback;
		return normalizeReliabilityStatus({
			...JSON.parse(raw),
			isNativeAndroid: false
		}, false);
	} catch {
		return fallback;
	}
}
function writePreviewStatusToStorage(status) {
	if (typeof window === "undefined" || !window.localStorage) return;
	try {
		window.localStorage.setItem(PREVIEW_RELIABILITY_STORAGE_KEY, JSON.stringify(status));
	} catch {}
}
var nativeReliabilitySubscribers = /* @__PURE__ */ new Set();
var appPermissionsSubscribers = /* @__PURE__ */ new Set();
function ensureGlobalReliabilityDispatcher() {
	if (typeof window === "undefined") return;
	window.__cuyaraOnReliabilityChanged = (rawStatus) => {
		nativeReliabilitySubscribers.forEach((cb) => cb(rawStatus));
	};
}
function ensureGlobalPermissionsDispatcher() {
	if (typeof window === "undefined") return;
	window.__cuyaraOnPermissionsChanged = (snap) => {
		appPermissionsSubscribers.forEach((cb) => cb(snap));
	};
}
function createSystemReliabilityBridge() {
	const nativeBridge = typeof window !== "undefined" ? window.__CuyaraCoreSystemBridge : void 0;
	const listeners = /* @__PURE__ */ new Set();
	const emit = (next) => {
		listeners.forEach((listener) => listener(next));
	};
	if (nativeBridge) {
		const parseNativeJson = (json) => {
			try {
				return normalizeReliabilityStatus(JSON.parse(json), true);
			} catch {
				return normalizeReliabilityStatus({ isNativeAndroid: true }, true);
			}
		};
		const getStatus = () => parseNativeJson(nativeBridge.getReliabilityStatusJson());
		const handleNativeReliabilityUpdate = (rawStatus) => {
			emit(normalizeReliabilityStatus(rawStatus, true));
		};
		ensureGlobalReliabilityDispatcher();
		nativeReliabilitySubscribers.add(handleNativeReliabilityUpdate);
		return {
			isNativeAndroid: true,
			getStatus,
			refreshStatus() {
				const next = getStatus();
				emit(next);
				return next;
			},
			requestNotifications() {
				nativeBridge.requestNotifications();
				return getStatus();
			},
			requestDisableBatteryOptimization() {
				nativeBridge.requestDisableBatteryOptimization();
				return getStatus();
			},
			openAutostartSettings() {
				nativeBridge.openAutostartSettings();
				return getStatus();
			},
			openOemBatterySettings() {
				nativeBridge.openOemBatterySettings();
				return getStatus();
			},
			openAppPermissionsSettings() {
				nativeBridge.openAppPermissionsSettings();
				return getStatus();
			},
			confirmAutostartEnabled(confirmed) {
				const next = parseNativeJson(nativeBridge.confirmAutostartEnabled(confirmed));
				emit(next);
				return next;
			},
			completeSetup() {
				const next = parseNativeJson(nativeBridge.completeSetup());
				emit(next);
				return next;
			},
			scheduleStudentAlarm(descriptor) {
				if (!nativeBridge.scheduleStudentAlarm) return { ok: false };
				try {
					const res = JSON.parse(nativeBridge.scheduleStudentAlarm(descriptor.alarmId, descriptor.title, descriptor.body, descriptor.triggerAtMs, descriptor.category, descriptor.accountId || "default"));
					return {
						ok: Boolean(res.ok),
						exact: res.exact
					};
				} catch {
					return { ok: false };
				}
			},
			cancelStudentAlarm(alarmId) {
				nativeBridge.cancelStudentAlarm?.(alarmId);
			},
			syncStudentAlarms(descriptors, accountId = "default") {
				nativeBridge.syncStudentAlarmsJson?.(JSON.stringify(descriptors), accountId);
			},
			getStudentAlarmCapabilities() {
				try {
					const raw = nativeBridge.getStudentAlarmCapabilitiesJson?.();
					if (raw) {
						const parsed = JSON.parse(raw);
						return {
							isNativeAndroid: true,
							canScheduleExactAlarms: Boolean(parsed.canScheduleExactAlarms),
							scheduledCount: Number(parsed.scheduledCount) || 0
						};
					}
				} catch {}
				return {
					isNativeAndroid: true,
					canScheduleExactAlarms: false,
					scheduledCount: 0
				};
			},
			openExactAlarmSettings() {
				nativeBridge.openExactAlarmSettings?.();
			},
			subscribe(listener) {
				ensureGlobalReliabilityDispatcher();
				nativeReliabilitySubscribers.add(handleNativeReliabilityUpdate);
				listeners.add(listener);
				return () => {
					listeners.delete(listener);
					if (listeners.size === 0) nativeReliabilitySubscribers.delete(handleNativeReliabilityUpdate);
				};
			}
		};
	}
	let previewState = readPreviewStatusFromStorage();
	const commitPreview = (patch) => {
		const mergedCheckStates = {
			...previewState.checkStates,
			...patch.checkStates ?? {}
		};
		previewState = normalizeReliabilityStatus({
			...previewState,
			...patch,
			checkStates: mergedCheckStates
		}, false);
		writePreviewStatusToStorage(previewState);
		emit(previewState);
		return previewState;
	};
	return {
		isNativeAndroid: false,
		getStatus: () => previewState,
		refreshStatus() {
			previewState = readPreviewStatusFromStorage();
			emit(previewState);
			return previewState;
		},
		requestNotifications() {
			return previewState;
		},
		requestDisableBatteryOptimization() {
			return previewState;
		},
		openAutostartSettings() {
			return previewState;
		},
		openOemBatterySettings() {
			return previewState;
		},
		openAppPermissionsSettings() {
			return previewState;
		},
		confirmAutostartEnabled(confirmed) {
			return commitPreview({
				autostartConfirmedByUser: confirmed,
				setupCompleted: confirmed ? previewState.setupCompleted : false,
				checkStates: {
					...previewState.checkStates,
					autostart: confirmed ? "ACTIVE" : "INACTIVE"
				}
			});
		},
		completeSetup() {
			if (!previewState.allRequiredReady) return previewState;
			return commitPreview({ setupCompleted: true });
		},
		setPreviewManufacturer(manufacturer) {
			const detected = detectOemDiagnosticProfile(manufacturer);
			return commitPreview({
				manufacturer,
				brand: manufacturer === "Browser Preview" ? "Web Simulator" : manufacturer,
				model: manufacturer === "Browser Preview" ? "Web Simulator" : detected.displayLabel,
				oemProfileKey: detected.key,
				oemDisplayLabel: detected.displayLabel,
				recommendedAutoStartIntent: detected.autoStartIntent,
				recommendedBatteryIntent: detected.batteryIntent,
				hasOemAutostartScreen: detected.requiresAggressiveOemAction || manufacturer === "Browser Preview"
			});
		},
		simulatePreviewCheck(patch) {
			const nextNotifications = patch.notificationsEnabled !== void 0 ? patch.notificationsEnabled : previewState.notificationsEnabled;
			const nextBattery = patch.batteryOptimizationIgnored !== void 0 ? patch.batteryOptimizationIgnored : previewState.batteryOptimizationIgnored;
			const nextAutoRevoke = patch.autoRevokeWhitelisted !== void 0 ? patch.autoRevokeWhitelisted : previewState.autoRevokeWhitelisted;
			return commitPreview({
				notificationsEnabled: nextNotifications,
				batteryOptimizationIgnored: nextBattery,
				autoRevokeWhitelisted: nextAutoRevoke,
				setupCompleted: nextNotifications && nextBattery && previewState.autostartConfirmedByUser ? previewState.setupCompleted : false,
				checkStates: {
					autostart: previewState.autostartConfirmedByUser ? "ACTIVE" : "INACTIVE",
					notifications: nextNotifications ? "ACTIVE" : "UNVERIFIABLE",
					batteryOptimization: nextBattery ? "ACTIVE" : "UNVERIFIABLE",
					autoRevoke: nextAutoRevoke ? "ACTIVE" : "UNVERIFIABLE"
				}
			});
		},
		resetPreviewSimulation() {
			const fresh = createDefaultPreviewStatus();
			previewState = fresh;
			writePreviewStatusToStorage(fresh);
			emit(fresh);
			return fresh;
		},
		scheduleStudentAlarm() {
			return {
				ok: true,
				exact: false
			};
		},
		cancelStudentAlarm() {},
		syncStudentAlarms() {},
		getStudentAlarmCapabilities() {
			return {
				isNativeAndroid: false,
				canScheduleExactAlarms: false,
				scheduledCount: 0
			};
		},
		openExactAlarmSettings() {},
		subscribe(listener) {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		}
	};
}
function getDefaultPermissionsSnapshot(isNativeAndroid = false) {
	return {
		isNativeAndroid,
		androidSdk: isNativeAndroid ? 33 : 0,
		notifications: {
			state: isNativeAndroid ? "NOT_REQUESTED" : "UNAVAILABLE",
			granted: false,
			required: true
		},
		location: {
			state: isNativeAndroid ? "NOT_REQUESTED" : "UNAVAILABLE",
			granted: false,
			required: true,
			fineGranted: false,
			coarseGranted: false
		},
		bluetooth: {
			state: isNativeAndroid ? "NOT_REQUESTED" : "UNAVAILABLE",
			granted: false,
			required: false,
			supported: isNativeAndroid
		},
		batteryOptimization: {
			state: isNativeAndroid ? "NOT_REQUESTED" : "UNAVAILABLE",
			granted: false,
			required: true
		}
	};
}
function readAppPermissionsStatus() {
	const nativeBridge = typeof window !== "undefined" ? window.__CuyaraCoreSystemBridge : void 0;
	if (!nativeBridge?.getPermissionsStatusJson) return getDefaultPermissionsSnapshot(Boolean(nativeBridge));
	try {
		const raw = JSON.parse(nativeBridge.getPermissionsStatusJson());
		const base = getDefaultPermissionsSnapshot(true);
		return {
			isNativeAndroid: true,
			androidSdk: typeof raw.androidSdk === "number" ? raw.androidSdk : base.androidSdk,
			notifications: {
				...base.notifications,
				...raw.notifications
			},
			location: {
				...base.location,
				...raw.location
			},
			bluetooth: {
				...base.bluetooth,
				...raw.bluetooth
			},
			batteryOptimization: {
				...base.batteryOptimization,
				...raw.batteryOptimization
			}
		};
	} catch {
		return getDefaultPermissionsSnapshot(true);
	}
}
function requestNativeLocationPermission() {
	if (typeof window !== "undefined") window.__CuyaraCoreSystemBridge?.requestLocationPermission?.();
}
function openNativeLocationSourceSettings() {
	if (typeof window !== "undefined") window.__CuyaraCoreSystemBridge?.openLocationSourceSettings?.();
}
function requestNativeBluetoothPermission() {
	if (typeof window !== "undefined") window.__CuyaraCoreSystemBridge?.requestBluetoothPermission?.();
}
function subscribeAppPermissions(listener) {
	if (typeof window === "undefined") return () => {};
	ensureGlobalPermissionsDispatcher();
	appPermissionsSubscribers.add(listener);
	return () => {
		appPermissionsSubscribers.delete(listener);
	};
}
var migrationFilePickSubscribers = /* @__PURE__ */ new Set();
var migrationFileSaveSubscribers = /* @__PURE__ */ new Set();
var onDemandLocationSubscribers = /* @__PURE__ */ new Set();
var migrationPickChunkBuffers = /* @__PURE__ */ new Map();
function ensureMigrationPickDispatcher() {
	if (typeof window === "undefined") return;
	window.__cuyaraOnMigrationFilePicked = (payload) => {
		migrationFilePickSubscribers.forEach((cb) => cb(payload));
	};
	const win = window;
	win.__cuyaraOnMigrationFilePickedChunkStart = (payload) => {
		const id = String(payload?.transferId ?? "");
		if (!id) return;
		migrationPickChunkBuffers.set(id, {
			fileName: String(payload?.fileName ?? "migration.cuyara.mig.enc"),
			sizeBytes: typeof payload?.sizeBytes === "number" ? payload.sizeBytes : 0,
			totalChunks: typeof payload?.totalChunks === "number" ? payload.totalChunks : 1,
			chunks: []
		});
	};
	win.__cuyaraOnMigrationFilePickedChunkData = (payload) => {
		const id = String(payload?.transferId ?? "");
		const entry = id ? migrationPickChunkBuffers.get(id) : void 0;
		const idx = typeof payload?.index === "number" ? payload.index : -1;
		if (entry && idx >= 0 && typeof payload?.chunk === "string") entry.chunks[idx] = payload.chunk;
	};
	win.__cuyaraOnMigrationFilePickedChunkEnd = (payload) => {
		const id = String(payload?.transferId ?? "");
		const entry = id ? migrationPickChunkBuffers.get(id) : void 0;
		if (id) migrationPickChunkBuffers.delete(id);
		if (!entry) return;
		const fullText = entry.chunks.join("");
		const assembled = {
			ok: fullText.length > 0,
			cancelled: false,
			fileName: entry.fileName,
			sizeBytes: entry.sizeBytes || fullText.length,
			contentText: fullText,
			...fullText.length === 0 ? {
				errorCode: "EMPTY_FILE",
				errorMessage: "Berkas yang dipilih kosong (0 byte)."
			} : {}
		};
		migrationFilePickSubscribers.forEach((cb) => cb(assembled));
	};
}
function ensureMigrationSaveDispatcher() {
	if (typeof window === "undefined") return;
	window.__cuyaraOnMigrationFileSaved = (payload) => {
		migrationFileSaveSubscribers.forEach((cb) => cb(payload));
	};
}
function ensureLocationResultDispatcher() {
	if (typeof window === "undefined") return;
	window.__cuyaraOnLocationResult = (payload) => {
		onDemandLocationSubscribers.forEach((cb) => cb(payload));
	};
}
function hasNativeMigrationFilePicker() {
	return typeof window !== "undefined" && typeof window.__CuyaraCoreSystemBridge?.pickMigrationFile === "function";
}
function pickNativeMigrationFile() {
	if (typeof window === "undefined" || !window.__CuyaraCoreSystemBridge?.pickMigrationFile) return Promise.resolve({
		ok: false,
		errorCode: "UNAVAILABLE",
		errorMessage: "Pemilih berkas native Android tidak tersedia."
	});
	return new Promise((resolve) => {
		ensureMigrationPickDispatcher();
		const timer = window.setTimeout(() => {
			migrationFilePickSubscribers.delete(onResult);
			resolve({
				ok: false,
				errorCode: "TIMEOUT",
				errorMessage: "Pemilih berkas Android tidak merespons tepat waktu."
			});
		}, 12e4);
		const onResult = (payload) => {
			window.clearTimeout(timer);
			migrationFilePickSubscribers.delete(onResult);
			resolve(payload);
		};
		migrationFilePickSubscribers.add(onResult);
		window.__CuyaraCoreSystemBridge?.pickMigrationFile?.();
	});
}
function hasNativeMigrationFileExporter() {
	return typeof window !== "undefined" && typeof window.__CuyaraCoreSystemBridge?.exportMigrationFile === "function";
}
function exportNativeMigrationFile(fileName, contentJson) {
	if (typeof window === "undefined" || !window.__CuyaraCoreSystemBridge?.exportMigrationFile) return Promise.resolve({
		ok: false,
		errorCode: "UNAVAILABLE",
		errorMessage: "Penyimpanan SAF Android tidak tersedia."
	});
	return new Promise((resolve) => {
		ensureMigrationSaveDispatcher();
		const timer = window.setTimeout(() => {
			migrationFileSaveSubscribers.delete(onSaved);
			resolve({
				ok: false,
				errorCode: "TIMEOUT",
				errorMessage: "Dialog penyimpanan berkas Android tidak merespons."
			});
		}, 12e4);
		const onSaved = (payload) => {
			window.clearTimeout(timer);
			migrationFileSaveSubscribers.delete(onSaved);
			resolve(payload);
		};
		migrationFileSaveSubscribers.add(onSaved);
		const bridge = window.__CuyaraCoreSystemBridge;
		const CHUNK_SIZE = 65536;
		if (contentJson.length > CHUNK_SIZE && typeof bridge?.beginMigrationExport === "function" && typeof bridge?.appendMigrationExportChunk === "function" && typeof bridge?.commitMigrationExport === "function") {
			const transferId = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
			let chunkOk = bridge.beginMigrationExport(transferId, fileName);
			for (let offset = 0; chunkOk && offset < contentJson.length; offset += CHUNK_SIZE) chunkOk = bridge.appendMigrationExportChunk(transferId, contentJson.slice(offset, offset + CHUNK_SIZE));
			if (chunkOk && bridge.commitMigrationExport(transferId)) return;
			window.clearTimeout(timer);
			migrationFileSaveSubscribers.delete(onSaved);
			resolve({
				ok: false,
				errorCode: "FILE_TOO_LARGE",
				errorMessage: "Gagal mengirim data ekspor terpecah ke bridge penyimpanan Android."
			});
			return;
		}
		bridge?.exportMigrationFile?.(fileName, contentJson);
	});
}
function setNativeLocationOptIn(_enabled) {
	if (typeof window !== "undefined") window.__CuyaraCoreSystemBridge?.setLocationOptInEnabled?.(true);
}
function requestNativeOnDemandLocationResult(timeoutMs = 15e3) {
	if (typeof window === "undefined" || !window.__CuyaraCoreSystemBridge?.requestOnDemandLocation) return Promise.resolve({
		ok: false,
		source: "NONE",
		precisionLevel: "NONE",
		errorCode: "UNSUPPORTED",
		errorMessage: "Bridge lokasi native Android tidak tersedia.",
		timestampMs: Date.now()
	});
	return new Promise((resolve) => {
		ensureLocationResultDispatcher();
		const bounded = Math.max(5e3, Math.min(3e4, timeoutMs));
		const timer = window.setTimeout(() => {
			onDemandLocationSubscribers.delete(onLoc);
			resolve({
				ok: false,
				source: "NONE",
				precisionLevel: "NONE",
				errorCode: "TIMEOUT",
				errorMessage: "Permintaan lokasi ke bridge Android melewati batas waktu.",
				timestampMs: Date.now()
			});
		}, bounded + 1e4);
		const onLoc = (payload) => {
			window.clearTimeout(timer);
			onDemandLocationSubscribers.delete(onLoc);
			resolve(payload);
		};
		onDemandLocationSubscribers.add(onLoc);
		window.__CuyaraCoreSystemBridge?.requestOnDemandLocation?.(bounded);
	});
}
// src/core/webBackendBridge.ts
var DEFAULT_REQUEST_TIMEOUT_MS = 15e3;
var DEFAULT_READINESS_WAIT_MS = 8e3;
var MAX_IDEMPOTENT_RETRIES = 2;
function appendQueryParam(params, key, value) {
	if (value === void 0 || value === "") return;
	params.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
}
var WebBackendBotBridge = class {
	constructor(options) {
		this.qrListeners = /* @__PURE__ */ new Set();
		this.statusListeners = /* @__PURE__ */ new Set();
		this.logListeners = /* @__PURE__ */ new Set();
		this.botsListeners = /* @__PURE__ */ new Set();
		this.telemetryListeners = /* @__PURE__ */ new Set();
		this.backendStatusListeners = /* @__PURE__ */ new Set();
		this.wsConnectionListeners = /* @__PURE__ */ new Set();
		this.unsubReliability = null;
		this.unsubRuntimePort = null;
		this.lastConnectedLocalPort = 0;
		this.ws = null;
		this.reconnectTimer = null;
		this.wsConnectAttempt = 0;
		this.wsConnecting = false;
		this.disposed = false;
		this.cachedLogs = [];
		this.activeBotId = "default";
		this.botContextEpoch = 1;
		this.backendReachable = true;
		this.wsConnected = false;
		this.inFlightGets = /* @__PURE__ */ new Map();
		this.getContactsPage = async (query = {}, signal) => {
			const params = ["paginated=1"];
			appendQueryParam(params, "limit", query.limit);
			appendQueryParam(params, "offset", query.offset);
			appendQueryParam(params, "q", query.q?.trim());
			if (query.group && query.group !== "ALL") appendQueryParam(params, "group", query.group);
			if (query.letter) appendQueryParam(params, "letter", query.letter.trim().toUpperCase());
			return this.requestJson(`/api/bot/contacts?${params.join("&")}`, { signal });
		};
		this.getCapturedMediaPage = async (query = {}, signal) => {
			const params = ["paginated=1"];
			appendQueryParam(params, "limit", query.limit);
			appendQueryParam(params, "offset", query.offset);
			appendQueryParam(params, "q", query.q?.trim());
			if (query.kind && query.kind !== "ALL") appendQueryParam(params, "kind", query.kind);
			if (query.source && query.source !== "ALL") appendQueryParam(params, "source", query.source);
			return this.requestJson(`/api/bot/media?${params.join("&")}`, { signal });
		};
		this.getMediaFileUrl = (mediaId, download = false) => {
			const cleanId = typeof mediaId === "string" ? mediaId.trim() : "";
			if (!cleanId) return "";
			const encoded = encodeURIComponent(cleanId);
			return buildAuthenticatedMediaUrl(`/api/bot/media/${encoded}/file`, {
				download,
				botId: this.activeBotId
			});
		};
		this.getMediaThumbnailUrl = (mediaId, width = 320) => {
			const cleanId = typeof mediaId === "string" ? mediaId.trim() : "";
			if (!cleanId) return "";
			const encoded = encodeURIComponent(cleanId);
			return buildAuthenticatedMediaUrl(`/api/bot/media/${encoded}/thumb?w=${Number.isFinite(width) ? Math.min(640, Math.max(120, Math.floor(width))) : 320}`, { botId: this.activeBotId });
		};
		this.reliability = options?.reliability ?? backendReliability;
		this.maxIdempotentRetries = options?.maxIdempotentRetries ?? MAX_IDEMPOTENT_RETRIES;
		this.readinessWaitMs = options?.readinessWaitMs ?? DEFAULT_READINESS_WAIT_MS;
		this.unsubReliability = this.reliability.subscribe((snap) => {
			this.setBackendReachable(snap.reachable);
		});
		this.unsubRuntimePort = onLocalRuntimeStatusChange((status) => {
			if (this.disposed || !status) return;
			if (status.state === "LISTENING" && status.port > 0) {
				if (this.lastConnectedLocalPort > 0 && status.port !== this.lastConnectedLocalPort) this.reconnectRealtime();
				this.lastConnectedLocalPort = status.port;
			}
		});
		if (typeof window !== "undefined") this.connectWebSocket();
	}
	getReliabilityController() {
		return this.reliability;
	}
	closeSocketCleanly(socket) {
		if (!socket) return;
		try {
			socket.onopen = null;
			socket.onmessage = null;
			socket.onclose = null;
			socket.onerror = null;
			socket.close();
		} catch {}
	}
	reconnectRealtime() {
		if (this.disposed) return;
		this.cachedLogs = [];
		this.wsConnectAttempt = 0;
		this.setWsConnected(false);
		if (this.reconnectTimer !== null) {
			clearTimeout(this.reconnectTimer);
			this.reconnectTimer = null;
		}
		this.closeSocketCleanly(this.ws);
		this.ws = null;
		this.connectWebSocket();
	}
	getActiveBotId() {
		return this.activeBotId;
	}
	getBotContextEpoch() {
		return this.botContextEpoch;
	}
	setActiveBotId(botId) {
		const clean = (botId || "default").trim() || "default";
		if (clean === this.activeBotId) return;
		const prevBotId = this.activeBotId;
		this.activeBotId = clean;
		this.botContextEpoch += 1;
		for (const [key, entry] of this.inFlightGets.entries()) if (entry.botId === prevBotId) this.inFlightGets.delete(key);
		this.cachedLogs = [];
		this.wsConnectAttempt = 0;
		this.setWsConnected(false);
		this.qrListeners.forEach((cb) => cb(null));
		if (this.reconnectTimer !== null) {
			clearTimeout(this.reconnectTimer);
			this.reconnectTimer = null;
		}
		this.closeSocketCleanly(this.ws);
		this.ws = null;
		this.connectWebSocket();
	}
	isBackendReachable() {
		return this.backendReachable;
	}
	isWsConnected() {
		return this.wsConnected;
	}
	onBackendReachability(listener) {
		this.backendStatusListeners.add(listener);
		return () => {
			this.backendStatusListeners.delete(listener);
		};
	}
	onWsConnectionChange(listener) {
		this.wsConnectionListeners.add(listener);
		listener(this.wsConnected);
		return () => {
			this.wsConnectionListeners.delete(listener);
		};
	}
	onBotsSnapshot(listener) {
		this.botsListeners.add(listener);
		return () => {
			this.botsListeners.delete(listener);
		};
	}
	onTelemetryEvent(listener) {
		this.telemetryListeners.add(listener);
		return () => {
			this.telemetryListeners.delete(listener);
		};
	}
	setBackendReachable(reachable) {
		if (this.backendReachable !== reachable) {
			this.backendReachable = reachable;
			this.backendStatusListeners.forEach((cb) => cb(reachable));
		}
	}
	setWsConnected(connected) {
		if (this.wsConnected !== connected) {
			this.wsConnected = connected;
			this.wsConnectionListeners.forEach((cb) => cb(connected));
		}
	}
	scheduleWsReconnect(baseDelayMs = 1500) {
		if (this.disposed || typeof window === "undefined") return;
		if (this.reconnectTimer !== null) {
			clearTimeout(this.reconnectTimer);
			this.reconnectTimer = null;
		}
		const base = computeBackoffDelayMs(this.wsConnectAttempt, baseDelayMs, 8e3);
		const delayMs = typeof document !== "undefined" && document.visibilityState === "hidden" ? Math.max(base, 3e4) : base;
		this.wsConnectAttempt = Math.min(this.wsConnectAttempt + 1, 6);
		this.reconnectTimer = setTimeout(() => {
			this.reconnectTimer = null;
			this.connectWebSocket();
		}, delayMs);
	}
	async resolveWsTicket() {
		if (isLocalEmbeddedAndroidMode() && !isLocalEmbeddedRuntimeReady()) {
			if (!(await this.reliability.waitForReady({ timeoutMs: Math.min(this.readinessWaitMs, 4e3) })).ok) return {
				okToConnect: false,
				ticket: "",
				shouldRetry: true
			};
		}
		const token = getSessionToken();
		const corrId = createCorrelationId("ws");
		try {
			const statusRes = await fetch(getApiUrl("/api/auth/status"), {
				credentials: "include",
				headers: {
					"x-cuyara-request-id": corrId,
					...getAuthHeaders()
				}
			});
			if (!statusRes.ok) {
				if (statusRes.status === 503 || statusRes.status >= 500) {
					this.reliability.markUnavailable({
						endpoint: "/api/auth/status",
						category: statusRes.status === 503 ? "BACKEND_STARTING" : "BACKEND_SERVER_ERROR",
						httpStatus: statusRes.status,
						correlationId: corrId,
						message: "Backend belum siap untuk stream WebSocket."
					});
					return {
						okToConnect: false,
						ticket: "",
						shouldRetry: true
					};
				}
				return {
					okToConnect: false,
					ticket: "",
					shouldRetry: false
				};
			}
			this.reliability.markReady();
			const status = await statusRes.json();
			if (!status.authEnforced) return {
				okToConnect: true,
				ticket: "",
				shouldRetry: false
			};
			if (!token && !status.user) return {
				okToConnect: false,
				ticket: "",
				shouldRetry: false
			};
			const ticketRes = await fetch(getApiUrl("/api/auth/ws-ticket"), {
				method: "POST",
				credentials: "include",
				headers: {
					"Content-Type": "application/json",
					"x-cuyara-request-id": corrId,
					...getAuthHeaders()
				},
				body: JSON.stringify({ botId: this.activeBotId })
			});
			if (ticketRes.status === 401) {
				const errBody = await ticketRes.json().catch(() => null);
				const errCode = typeof errBody?.code === "string" ? errBody.code : "";
				const errMsg = typeof errBody?.error === "string" ? errBody.error : void 0;
				if (errCode === "OWNER_LOCKED") notifyOwnerLocked();
				else if (errCode === "DASHBOARD_TOKEN_REQUIRED") notifyDashboardTokenInvalid(errMsg);
				else if (errCode === "REMOTE_TOKEN_REQUIRED" || errCode === "REMOTE_TOKEN_INVALID") notifyRemoteTokenInvalid(errMsg);
				else notifyUnauthorized();
				return {
					okToConnect: false,
					ticket: "",
					shouldRetry: false
				};
			}
			if (!ticketRes.ok) return {
				okToConnect: false,
				ticket: "",
				shouldRetry: ticketRes.status === 503 || ticketRes.status >= 500
			};
			const ticketData = await ticketRes.json();
			return {
				okToConnect: Boolean(ticketData.ticket),
				ticket: ticketData.ticket ?? "",
				shouldRetry: !ticketData.ticket
			};
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Koneksi WS gagal.";
			this.reliability.markUnavailable({
				endpoint: "/api/auth/status",
				category: "BACKEND_UNREACHABLE",
				correlationId: corrId,
				message: msg
			});
			return {
				okToConnect: false,
				ticket: "",
				shouldRetry: true
			};
		}
	}
	async connectWebSocket() {
		if (this.disposed || typeof window === "undefined" || this.wsConnecting) return;
		this.wsConnecting = true;
		const targetBotId = this.activeBotId;
		const targetEpoch = this.botContextEpoch;
		try {
			const { okToConnect, ticket, shouldRetry } = await this.resolveWsTicket();
			if (this.disposed || targetEpoch !== this.botContextEpoch || targetBotId !== this.activeBotId) return;
			if (!okToConnect) {
				this.setWsConnected(false);
				if (shouldRetry) this.scheduleWsReconnect(1500);
				return;
			}
			const query = `botId=${encodeURIComponent(targetBotId)}${ticket ? `&ticket=${encodeURIComponent(ticket)}` : ""}`;
			const wsUrl = getWsUrl(`/ws/bot?${query}`);
			const socket = new WebSocket(wsUrl);
			this.ws = socket;
			socket.onopen = () => {
				if (this.disposed || targetEpoch !== this.botContextEpoch) {
					try {
						socket.close();
					} catch {}
					return;
				}
				const activeLocalStatus = getLocalRuntimeStatus();
				if (activeLocalStatus?.port && activeLocalStatus.port > 0) this.lastConnectedLocalPort = activeLocalStatus.port;
				this.wsConnectAttempt = 0;
				this.reliability.markReady();
				this.setWsConnected(true);
			};
			socket.onmessage = (event) => {
				if (targetEpoch !== this.botContextEpoch) return;
				try {
					const msg = JSON.parse(String(event.data));
					if (msg.type === "bots") {
						if (msg.data.activeBotId && msg.data.activeBotId !== this.activeBotId) this.setActiveBotId(msg.data.activeBotId);
						this.botsListeners.forEach((cb) => cb(msg.data));
						return;
					}
					if (msg.type === "telemetry_event") {
						this.telemetryListeners.forEach((cb) => cb(msg.data));
						return;
					}
					if (msg.botId && msg.botId !== this.activeBotId) return;
					if (msg.type === "snapshot") {
						this.cachedLogs = msg.data.logs ?? [];
						this.qrListeners.forEach((cb) => cb(msg.data.qrData ?? null));
						this.statusListeners.forEach((cb) => cb(msg.data.info.connectionState, msg.data.info));
						if (msg.data.botsSnapshot) this.botsListeners.forEach((cb) => cb(msg.data.botsSnapshot));
						if (Array.isArray(msg.data.telemetryEvents)) for (let i = msg.data.telemetryEvents.length - 1; i >= 0; i -= 1) this.telemetryListeners.forEach((cb) => cb(msg.data.telemetryEvents[i]));
						for (let i = this.cachedLogs.length - 1; i >= 0; i -= 1) this.logListeners.forEach((cb) => cb(this.cachedLogs[i]));
					} else if (msg.type === "status") this.statusListeners.forEach((cb) => cb(msg.data.connectionState, msg.data));
					else if (msg.type === "qr") this.qrListeners.forEach((cb) => cb(msg.data));
					else if (msg.type === "log") {
						this.cachedLogs = [msg.data, ...this.cachedLogs].slice(0, 300);
						this.logListeners.forEach((cb) => cb(msg.data));
					}
				} catch {}
			};
			socket.onclose = (event) => {
				if (this.ws === socket) this.ws = null;
				this.closeSocketCleanly(socket);
				this.setWsConnected(false);
				if (event.code === 4001) {
					const reason = String(event.reason || "").trim();
					if (reason.startsWith("REMOTE_")) {
						notifyRemoteTokenInvalid(reason === "REMOTE_TOKEN_ROTATED" ? "Token perangkat remote telah diputar. Masukkan token baru atau lakukan pairing ulang." : reason === "REMOTE_DISABLED" ? "Akses Remote Control internet telah dinonaktifkan oleh Owner di HP host." : "Akses perangkat remote ini telah dicabut atau kedaluwarsa.");
						return;
					}
					if (reason.startsWith("LAN_") || reason.startsWith("DASHBOARD_")) {
						notifyDashboardTokenInvalid("Token Local Web Dashboard (#DASBOR) tidak valid, kedaluwarsa, atau dicabut.");
						return;
					}
					if (reason === "OWNER_LOCKED" || reason === "OWNER_PIN_CHANGED" || reason === "OWNER_PIN_RECOVERED") {
						notifyOwnerLocked();
						return;
					}
					notifyUnauthorized();
					return;
				}
				if (!this.disposed && targetEpoch === this.botContextEpoch) this.scheduleWsReconnect(2e3);
			};
			socket.onerror = () => {
				this.setWsConnected(false);
				if (this.ws === socket) this.ws = null;
				this.closeSocketCleanly(socket);
				if (!this.disposed && targetEpoch === this.botContextEpoch) this.scheduleWsReconnect(2e3);
			};
		} catch {
			this.setWsConnected(false);
			if (!this.disposed) this.scheduleWsReconnect(2e3);
		} finally {
			this.wsConnecting = false;
		}
	}
	dispose() {
		this.disposed = true;
		const disposeReason = normalizeAbortReason("WebBackendBotBridge disposed");
		for (const [key, entry] of this.inFlightGets.entries()) {
			if (!entry.controller.signal.aborted) entry.controller.abort(disposeReason);
			this.inFlightGets.delete(key);
		}
		this.setWsConnected(false);
		if (this.reconnectTimer !== null) {
			clearTimeout(this.reconnectTimer);
			this.reconnectTimer = null;
		}
		this.unsubReliability?.();
		this.unsubReliability = null;
		this.unsubRuntimePort?.();
		this.unsubRuntimePort = null;
		this.closeSocketCleanly(this.ws);
		this.ws = null;
		this.qrListeners.clear();
		this.statusListeners.clear();
		this.logListeners.clear();
		this.botsListeners.clear();
		this.telemetryListeners.clear();
		this.backendStatusListeners.clear();
		this.wsConnectionListeners.clear();
	}
	withBotQuery(url, botId) {
		return `${url}${url.includes("?") ? "&" : "?"}botId=${encodeURIComponent(botId)}`;
	}
	async sleepWithAbort(ms, signal) {
		if (signal?.aborted) throw normalizeAbortReason(signal.reason, "Permintaan dibatalkan sebelum retry.");
		await new Promise((resolve, reject) => {
			const onAbort = () => {
				clearTimeout(timer);
				reject(normalizeAbortReason(signal?.reason, "Permintaan dibatalkan saat menunggu retry."));
			};
			const timer = setTimeout(() => {
				signal?.removeEventListener("abort", onAbort);
				resolve();
			}, ms);
			signal?.addEventListener("abort", onAbort, { once: true });
		});
	}
	async awaitSharedGet(entry, externalSignal) {
		if (externalSignal?.aborted) throw normalizeAbortReason(externalSignal.reason, "Permintaan dibatalkan oleh pemanggil.");
		entry.waiters += 1;
		if (!externalSignal) try {
			return await entry.promise;
		} finally {
			entry.waiters = Math.max(0, entry.waiters - 1);
			entry.cleanup();
		}
		return await new Promise((resolve, reject) => {
			let settled = false;
			const onExternalAbort = () => {
				if (settled) return;
				settled = true;
				externalSignal.removeEventListener("abort", onExternalAbort);
				entry.waiters = Math.max(0, entry.waiters - 1);
				const abortErr = normalizeAbortReason(externalSignal.reason, "Permintaan dibatalkan karena perubahan lifecycle.");
				if (entry.waiters <= 0 && !entry.controller.signal.aborted) entry.controller.abort(abortErr);
				entry.cleanup();
				reject(abortErr);
			};
			externalSignal.addEventListener("abort", onExternalAbort, { once: true });
			entry.promise.then((value) => {
				if (settled) return;
				settled = true;
				externalSignal.removeEventListener("abort", onExternalAbort);
				entry.waiters = Math.max(0, entry.waiters - 1);
				entry.cleanup();
				resolve(value);
			}, (err) => {
				if (settled) return;
				settled = true;
				externalSignal.removeEventListener("abort", onExternalAbort);
				entry.waiters = Math.max(0, entry.waiters - 1);
				entry.cleanup();
				reject(err);
			});
		});
	}
	async executeRequestAttempts(params) {
		const { url, fetchInit, requestBotId, requestEpoch, allowRetry, timeoutMs, lifecycleSignal } = params;
		const maxAttempts = allowRetry ? 1 + this.maxIdempotentRetries : 1;
		for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
			if (lifecycleSignal?.aborted) throw normalizeAbortReason(lifecycleSignal.reason, "Permintaan dibatalkan oleh pemanggil.");
			if (requestEpoch !== this.botContextEpoch || requestBotId !== this.activeBotId) throw new StaleBotContextError(requestBotId, this.activeBotId);
			const correlationId = createCorrelationId("api");
			const controller = new AbortController();
			let timedOut = false;
			const onLifecycleAbort = () => {
				controller.abort(normalizeAbortReason(lifecycleSignal?.reason, "Permintaan dibatalkan karena perubahan lifecycle."));
			};
			lifecycleSignal?.addEventListener("abort", onLifecycleAbort, { once: true });
			const timer = timeoutMs > 0 ? setTimeout(() => {
				timedOut = true;
				controller.abort(createTimeoutAbortReason(url, timeoutMs));
			}, timeoutMs) : null;
			try {
				const res = await fetch(getApiUrl(this.withBotQuery(url, requestBotId)), {
					...fetchInit,
					credentials: fetchInit.credentials ?? "include",
					signal: controller.signal,
					headers: {
						"Content-Type": "application/json",
						"x-bot-id": requestBotId,
						"x-cuyara-request-id": correlationId,
						...getAuthHeaders(),
						...fetchInit.headers ?? {}
					}
				});
				const text = await res.text();
				let parsed = {};
				try {
					parsed = text ? JSON.parse(text) : {};
				} catch {
					parsed = { error: text };
				}
				if (requestEpoch !== this.botContextEpoch || requestBotId !== this.activeBotId) throw new StaleBotContextError(requestBotId, this.activeBotId);
				if (!res.ok) {
					const errCode = typeof parsed.code === "string" ? parsed.code : "";
					const errDomainHint = typeof parsed.errorDomain === "string" ? parsed.errorDomain : "";
					const rawErrMsg = typeof parsed.error === "string" ? parsed.error : `HTTP ${res.status}`;
					const classified = classifyApiFailure({
						endpoint: url,
						httpStatus: res.status,
						code: errCode,
						errorDomain: errDomainHint,
						message: rawErrMsg,
						localRuntimeState: getLocalRuntimeStatus()?.state ?? null,
						correlationId
					});
					if (res.status === 401 && classified.domain === "AUTH") {
						if (errCode === "OWNER_LOCKED") notifyOwnerLocked();
						else if (errCode === "DASHBOARD_TOKEN_REQUIRED") notifyDashboardTokenInvalid(rawErrMsg);
						else if (errCode === "REMOTE_TOKEN_REQUIRED" || errCode === "REMOTE_TOKEN_INVALID") notifyRemoteTokenInvalid(rawErrMsg);
						else notifyUnauthorized();
					} else if (res.status === 403 && errCode === "REMOTE_DISABLED") notifyRemoteTokenInvalid(rawErrMsg);
					if (classified.domain === "BACKEND" && classified.affectsBackendReachability) this.reliability.markUnavailable({
						endpoint: url,
						category: classified.category,
						httpStatus: res.status,
						correlationId,
						message: classified.userMessage
					});
					else this.reliability.recordNonFatalFailure({
						domain: classified.domain,
						category: classified.category,
						endpoint: url,
						httpStatus: res.status,
						correlationId,
						message: classified.userMessage
					});
					if (allowRetry && classified.retryable && attempt + 1 < maxAttempts) {
						const backoffMs = computeBackoffDelayMs(attempt, 350, 2200);
						await this.sleepWithAbort(backoffMs, lifecycleSignal);
						continue;
					}
					throw new CuyaraClassifiedError({
						message: classified.userMessage,
						domain: classified.domain,
						category: classified.category,
						httpStatus: res.status,
						code: errCode || classified.category,
						correlationId,
						retryable: classified.retryable,
						endpoint: url
					});
				}
				this.reliability.markReady();
				return parsed;
			} catch (err) {
				if (err instanceof StaleBotContextError || err instanceof CuyaraClassifiedError) throw err;
				if (requestEpoch !== this.botContextEpoch || requestBotId !== this.activeBotId) throw new StaleBotContextError(requestBotId, this.activeBotId);
				if (!timedOut && (Boolean(lifecycleSignal?.aborted) || isLifecycleAbortError(controller.signal.reason) || isLifecycleAbortError(err))) throw normalizeAbortReason(lifecycleSignal?.aborted ? lifecycleSignal.reason : err, "Permintaan dibatalkan karena perubahan lifecycle.");
				const effectiveTimeout = timedOut || isTimeoutAbortError(controller.signal.reason) || isTimeoutAbortError(err);
				const isNetworkErr = !effectiveTimeout && err instanceof TypeError;
				const errMessage = effectiveTimeout ? createTimeoutAbortReason(url, timeoutMs).message : err instanceof Error ? err.message : void 0;
				const classified = classifyApiFailure({
					endpoint: url,
					timedOut: effectiveTimeout,
					networkError: isNetworkErr,
					message: errMessage,
					localRuntimeState: getLocalRuntimeStatus()?.state ?? null,
					correlationId
				});
				if (classified.affectsBackendReachability) this.reliability.markUnavailable({
					endpoint: url,
					category: classified.category,
					httpStatus: null,
					correlationId,
					message: classified.userMessage
				});
				else this.reliability.recordNonFatalFailure({
					domain: classified.domain,
					category: classified.category,
					endpoint: url,
					httpStatus: null,
					correlationId,
					message: classified.userMessage
				});
				if (allowRetry && classified.retryable && attempt + 1 < maxAttempts) {
					const backoffMs = computeBackoffDelayMs(attempt, 350, 2200);
					await this.sleepWithAbort(backoffMs, lifecycleSignal);
					continue;
				}
				throw new CuyaraClassifiedError({
					message: classified.userMessage,
					domain: classified.domain,
					category: classified.category,
					httpStatus: null,
					code: classified.category,
					correlationId,
					retryable: classified.retryable,
					endpoint: url
				});
			} finally {
				if (timer) clearTimeout(timer);
				lifecycleSignal?.removeEventListener("abort", onLifecycleAbort);
			}
		}
		throw new CuyaraClassifiedError({
			message: "Permintaan gagal setelah beberapa kali percobaan.",
			domain: "BACKEND",
			category: "BACKEND_UNREACHABLE",
			endpoint: url
		});
	}
	async requestJson(url, init) {
		const { timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS, signal: externalSignal, idempotent: explicitIdempotent, skipReadinessGate, ...fetchInit } = init ?? {};
		if (externalSignal?.aborted) throw normalizeAbortReason(externalSignal.reason, "Permintaan dibatalkan sebelum dikirim.");
		const requestBotId = this.activeBotId;
		const requestEpoch = this.botContextEpoch;
		const method = String(fetchInit.method ?? "GET").toUpperCase();
		const allowRetry = isIdempotentRequest(method, url, explicitIdempotent);
		if (!skipReadinessGate) {
			if (!this.reliability.getSnapshot().ready || isLocalEmbeddedAndroidMode() && !isLocalEmbeddedRuntimeReady()) {
				const probe = await this.reliability.waitForReady({ timeoutMs: this.readinessWaitMs });
				if (!probe.ok) {
					const msg = isLocalEmbeddedAndroidMode() ? getLocalEmbeddedUnavailableError().message : probe.errorMessage || "Backend Node.js belum siap menerima permintaan.";
					throw new CuyaraClassifiedError({
						message: msg,
						domain: "BACKEND",
						category: probe.errorCategory ?? "BACKEND_STARTING",
						httpStatus: probe.httpStatus ?? null,
						retryable: true,
						endpoint: url
					});
				}
				if (externalSignal?.aborted) throw normalizeAbortReason(externalSignal.reason, "Permintaan dibatalkan saat menunggu backend siap.");
			}
		}
		if (method === "GET" && fetchInit.body === void 0 && !fetchInit.headers) {
			const dedupeKey = `${requestBotId}::${requestEpoch}::${getSessionToken() ?? ""}::${timeoutMs}::${url}`;
			const existing = this.inFlightGets.get(dedupeKey);
			if (existing && !existing.settled && !existing.controller.signal.aborted) return this.awaitSharedGet(existing, externalSignal ?? void 0);
			const sharedController = new AbortController();
			const entry = {
				dedupeKey,
				botId: requestBotId,
				botEpoch: requestEpoch,
				controller: sharedController,
				promise: Promise.resolve(void 0),
				waiters: 0,
				settled: false,
				cleanup: () => {
					if (entry.settled || entry.waiters <= 0 && entry.controller.signal.aborted) {
						if (this.inFlightGets.get(dedupeKey) === entry) this.inFlightGets.delete(dedupeKey);
					}
				}
			};
			entry.promise = this.executeRequestAttempts({
				url,
				fetchInit,
				requestBotId,
				requestEpoch,
				allowRetry,
				timeoutMs,
				lifecycleSignal: sharedController.signal
			}).finally(() => {
				entry.settled = true;
				if (this.inFlightGets.get(dedupeKey) === entry) this.inFlightGets.delete(dedupeKey);
			});
			this.inFlightGets.set(dedupeKey, entry);
			return this.awaitSharedGet(entry, externalSignal ?? void 0);
		}
		return this.executeRequestAttempts({
			url,
			fetchInit,
			requestBotId,
			requestEpoch,
			allowRetry,
			timeoutMs,
			lifecycleSignal: externalSignal ?? void 0
		});
	}
	async startBot() {
		const info = await this.requestJson("/api/bot/start", { method: "POST" });
		this.statusListeners.forEach((cb) => cb(info.connectionState, info));
	}
	async requestQrPairing(isRefresh = false) {
		const endpoint = isRefresh ? "/api/bot/qr/refresh" : "/api/bot/qr/request";
		const info = await this.requestJson(endpoint, { method: "POST" });
		this.qrListeners.forEach((cb) => cb(info.lastQrData));
		this.statusListeners.forEach((cb) => cb(info.connectionState, info));
		return info;
	}
	async stopBot() {
		const info = await this.requestJson("/api/bot/stop", { method: "POST" });
		this.qrListeners.forEach((cb) => cb(null));
		this.statusListeners.forEach((cb) => cb(info.connectionState, info));
	}
	async reconnectBot() {
		const info = await this.requestJson("/api/bot/reconnect", { method: "POST" });
		this.statusListeners.forEach((cb) => cb(info.connectionState, info));
	}
	async requestPairingCode(phoneNumber) {
		const res = await this.requestJson("/api/bot/pairing-code", {
			method: "POST",
			timeoutMs: 6e4,
			idempotent: false,
			body: JSON.stringify({ phoneNumber })
		});
		this.qrListeners.forEach((cb) => cb(null));
		this.statusListeners.forEach((cb) => cb(res.info.connectionState, res.info));
		return res.code;
	}
	receiveQr(listener) {
		this.qrListeners.add(listener);
		return () => {
			this.qrListeners.delete(listener);
		};
	}
	receiveConnectionStatus(listener) {
		this.statusListeners.add(listener);
		return () => {
			this.statusListeners.delete(listener);
		};
	}
	receiveBotLog(listener) {
		this.logListeners.add(listener);
		return () => {
			this.logListeners.delete(listener);
		};
	}
	async updateBotConfig(patch) {
		return this.requestJson("/api/bot/config", {
			method: "PUT",
			body: JSON.stringify(patch)
		});
	}
	async getBotConfig() {
		return this.requestJson("/api/bot/config");
	}
	async getContacts() {
		return this.requestJson("/api/bot/contacts");
	}
	async getBotInfo() {
		return this.requestJson("/api/bot/info");
	}
	async syncContacts() {
		return this.requestJson("/api/bot/contacts/sync", { method: "POST" });
	}
	async deleteSession() {
		const info = await this.requestJson("/api/bot/session", { method: "DELETE" });
		this.qrListeners.forEach((cb) => cb(null));
		this.statusListeners.forEach((cb) => cb(info.connectionState, info));
	}
	async postStory(payload) {
		return this.requestJson("/api/bot/story", {
			method: "POST",
			body: JSON.stringify(payload)
		});
	}
	async executeBotCommand(commandText) {
		return this.requestJson("/api/bot/commands/execute", {
			method: "POST",
			body: JSON.stringify({ commandText })
		});
	}
	async getCapturedMedia() {
		return this.requestJson("/api/bot/media");
	}
	async getPlugins() {
		return this.requestJson("/api/bot/plugins");
	}
	async upsertAutoResponder(rule) {
		return this.requestJson("/api/bot/plugins/responder", {
			method: "POST",
			body: JSON.stringify(rule)
		});
	}
	async deleteAutoResponder(id) {
		return this.requestJson(`/api/bot/plugins/responder/${encodeURIComponent(id)}`, { method: "DELETE" });
	}
	async upsertScheduledTask(task) {
		return this.requestJson("/api/bot/plugins/scheduler", {
			method: "POST",
			body: JSON.stringify(task)
		});
	}
	async deleteScheduledTask(id) {
		return this.requestJson(`/api/bot/plugins/scheduler/${encodeURIComponent(id)}`, { method: "DELETE" });
	}
	async getLogs() {
		const list = await this.requestJson("/api/bot/logs");
		this.cachedLogs = list;
		return list;
	}
	async clearLogs() {
		await this.requestJson("/api/bot/logs", { method: "DELETE" });
		this.cachedLogs = [];
	}
};
// src/core/botBridge.ts
var AUTOREADSTORY_SOURCE_REPO = "https://github.com/itsmecuya/CUYARA-Core";
var DEFAULT_EMOJI_PRESETS = [
	"❤️",
	"🔥",
	"👍",
	"😂",
	"😍",
	"👏",
	"🎉",
	"💯"
];
var DEFAULT_AUTOREADSTORY_CONFIG = {
	autoReadStatus: false,
	autoLikeStatus: false,
	downloadMediaStatus: true,
	sensorNomor: false,
	antiTelpon: false,
	autoKickStory: false,
	viewOnce: true,
	antiDeleteMessage: true,
	antiEditMessage: true,
	autoFollowChannel: true,
	accessMode: "SELF",
	language: "id",
	emojis: [
		"❤️",
		"🔥",
		"👍"
	],
	blackList: [],
	whiteList: [],
	priorityNumbers: [],
	forwardTargetMode: "OWNER",
	forwardTargetJid: "",
	commandPrefixes: [
		".",
		"#",
		"!",
		"/"
	],
	commandTriggerMode: "PREFIX_OPTIONAL",
	customCommandPrefix: "",
	commandCaseInsensitive: true,
	privacySettings: {
		markOnlineOnConnect: false,
		lastSeenPrivacy: "contacts",
		onlinePrivacy: "match_last_seen",
		readReceiptsPrivacy: "all",
		profilePicturePrivacy: "contacts",
		statusPrivacy: "contacts"
	},
	downloadFolder: "status_media",
	reconnectNotifyOwnerEnabled: true,
	reconnectNotifyOwnerNumber: "",
	reconnectNotifyDeveloperEnabled: true,
	reconnectNotifyDeveloperNumber: "628172300004",
	additionalOwnerNumbers: [],
	nativeInteractiveEnabled: false,
	nativePollMenuEnabled: false,
	nativeQuickReplyTestEnabled: false,
	locationRequired: true,
	locationOptInEnabled: true
};
var SENSITIVE_PATTERNS = [/(noiseKey|signedIdentityKey|signedPreKey|advSecretKey|pairingKey|privateKey|encKey|macKey|auth_info|creds\.json|me\.id)(["']?\s*[:=]\s*["']?)[^\s,"'}]+/gi, /(bearer|token|secret|password|apikey|session_key)\s*[:=]\s*\S+/gi];
/**
* Redacts private keys, auth credentials, and sensitive tokens from any log line.
*/
function sanitizeBotLogMessage(raw) {
	let sanitized = raw;
	for (const rx of SENSITIVE_PATTERNS) sanitized = sanitized.replace(rx, "$1=[REDACTED]");
	return sanitized;
}
/**
* Implements `sensorNomor` behavior for CUYARA Core:
* masks middle digits of a phone number or JID when privacy masking is enabled.
*/
function formatPhoneWithSensor(rawPhoneOrJid, sensorNomor) {
	const clean = rawPhoneOrJid.replace(/@s\.whatsapp\.net$/i, "").trim();
	if (!clean) return "-";
	if (!sensorNomor) return clean;
	const digits = clean.replace(/\D/g, "");
	if (digits.length < 7) return "***";
	return `${digits.slice(0, 4)}****${digits.slice(-3)}`;
}
function normalizePhoneNumberInput(raw) {
	let digits = String(raw ?? "").replace(/\D/g, "");
	while (digits.startsWith("00")) digits = digits.slice(2);
	if (digits.startsWith("620")) digits = `62${digits.slice(3)}`;
	else if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
	return digits;
}
function validateWhatsAppPhoneInput(raw, lang = "id") {
	const digits = normalizePhoneNumberInput(raw);
	if (!digits || digits.length < 8 || digits.length > 15) return {
		valid: false,
		digits,
		reason: lang === "id" ? "Nomor WhatsApp tidak valid. Masukkan format internasional 8-15 digit (contoh: 6281234567890 atau 081234567890)." : "Invalid WhatsApp phone number. Enter 8-15 international digits (e.g. 6281234567890 or 081234567890)."
	};
	if (digits.startsWith("62") && (digits.length < 10 || digits[2] === "0")) return {
		valid: false,
		digits,
		reason: lang === "id" ? "Nomor Indonesia tidak valid. Gunakan awalan 628... atau 08... (min. 10 digit)." : "Invalid Indonesian WhatsApp number. Start with 628... or 08... (min. 10 digits)."
	};
	return {
		valid: true,
		digits
	};
}
function generateDeterministicMockCode(digits, timestampMs) {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
	let seed = 0x811c9dc5;
	const src = `${digits}:${timestampMs}`;
	for (let i = 0; i < src.length; i += 1) {
		seed ^= src.charCodeAt(i);
		seed = Math.imul(seed, 16777619) >>> 0;
	}
	let code = "";
	for (let i = 0; i < 8; i += 1) {
		seed = Math.imul(seed ^ i + 13, 1664525) + 0x3c6ef35f;
		code += alphabet[Math.abs(seed) % 32];
	}
	return `${code.slice(0, 4)}-${code.slice(4, 8)}`;
}
var INITIAL_MOCK_CONTACTS = [
	{
		jid: "6281234567890@s.whatsapp.net",
		phoneNumber: "6281234567890",
		name: "Andi Pratama",
		notify: "Andi",
		lastSyncedAtMs: 17333e8
	},
	{
		jid: "6281398765432@s.whatsapp.net",
		phoneNumber: "6281398765432",
		name: "Siti Rahma",
		notify: "Rahma",
		lastSyncedAtMs: 17333e8
	},
	{
		jid: "6285711223344@s.whatsapp.net",
		phoneNumber: "6285711223344",
		name: "Budi Santoso",
		notify: "Budi S",
		lastSyncedAtMs: 17333e8
	},
	{
		jid: "6287855667788@s.whatsapp.net",
		phoneNumber: "6287855667788",
		name: "Dewi Lestari",
		notify: "Dewi",
		lastSyncedAtMs: 17333e8
	},
	{
		jid: "6289612340099@s.whatsapp.net",
		phoneNumber: "6289612340099",
		name: "Rizky Hidayat",
		notify: "Rizky",
		lastSyncedAtMs: 17333e8
	}
];
/**
* Mock runtime adapter for UI preview ONLY.
* Explicitly marks isMock=true, never initiates real WhatsApp sockets,
* never stores session credentials in browser localStorage, and never claims
* WhatsApp is connected until a simulated or real runtime handshake occurs.
*/
var MockAutoReadStoryBridge = class {
	constructor(initialLanguage = "id") {
		this.pairingRequestInFlight = false;
		this.qrListeners = /* @__PURE__ */ new Set();
		this.statusListeners = /* @__PURE__ */ new Set();
		this.logListeners = /* @__PURE__ */ new Set();
		this.getContactsPage = async (query = {}, signal) => {
			if (signal?.aborted) {
				const err = /* @__PURE__ */ new Error("Request aborted");
				err.name = "AbortError";
				throw err;
			}
			return paginateAndFilterContacts(this.contacts, query, {
				blackList: this.config.blackList ?? [],
				whiteList: this.config.whiteList ?? [],
				priorityNumbers: this.config.priorityNumbers ?? []
			});
		};
		this.getCapturedMediaPage = async (query = {}, signal) => {
			if (signal?.aborted) {
				const err = /* @__PURE__ */ new Error("Request aborted");
				err.name = "AbortError";
				throw err;
			}
			return paginateAndFilterMedia(this.capturedMedia, query);
		};
		this.config = {
			...DEFAULT_AUTOREADSTORY_CONFIG,
			language: initialLanguage,
			emojis: [...DEFAULT_AUTOREADSTORY_CONFIG.emojis],
			blackList: [],
			whiteList: []
		};
		this.contacts = [...INITIAL_MOCK_CONTACTS];
		this.capturedMedia = [];
		this.logs = [];
		this.info = {
			isMock: true,
			runtimeLabel: "MOCK ADAPTER (UI Preview · Bukan Koneksi WhatsApp Sungguhan)",
			sourceRepository: AUTOREADSTORY_SOURCE_REPO,
			connectionState: "DISCONNECTED",
			connectedPhone: null,
			connectedName: null,
			connectedJid: null,
			sessionExists: false,
			sessionDirectory: "/data/user/0/com.cuyara.core/files/core_bot/auth_info_baileys",
			lastQrData: null,
			lastPairingCode: null,
			lastUpdatedAtMs: Date.now(),
			lastError: null,
			stats: {
				storiesRead: 0,
				storiesLiked: 0,
				mediaDownloaded: 0,
				viewOnceCaptured: 0,
				callsRejected: 0,
				groupKicks: 0,
				storiesPosted: 0
			}
		};
		this.pushLog("INFO", "SYSTEM", "[MOCK] Bridge UI CUYARA Core (com.cuyara.core) diinisialisasi dalam status DISCONNECTED. Tidak ada sesi atau koneksi WhatsApp nyata.");
	}
	pushLog(severity, category, message) {
		const entry = {
			id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
			timestampMs: Date.now(),
			severity,
			category,
			message: sanitizeBotLogMessage(message)
		};
		this.logs = [entry, ...this.logs].slice(0, 300);
		this.logListeners.forEach((cb) => cb(entry));
	}
	emitStatus(state, patch = {}) {
		this.info = {
			...this.info,
			...patch,
			isMock: true,
			connectionState: state,
			lastUpdatedAtMs: Date.now()
		};
		const snapshot = this.cloneInfo();
		this.statusListeners.forEach((cb) => cb(state, snapshot));
	}
	emitQr(qrData) {
		this.info = {
			...this.info,
			lastQrData: qrData,
			lastUpdatedAtMs: Date.now()
		};
		this.qrListeners.forEach((cb) => cb(qrData));
	}
	cloneInfo() {
		return {
			...this.info,
			stats: { ...this.info.stats }
		};
	}
	getInitialLogs() {
		return [...this.logs];
	}
	async startBot() {
		if (this.info.connectionState === "CONNECTED" || this.info.connectionState === "CONNECTING") {
			this.pushLog("WARN", "CONNECTION", "[MOCK] Bot sudah berjalan atau sedang menghubungkan.");
			return;
		}
		this.emitStatus("CONNECTING", { lastError: null });
		this.pushLog("INFO", "CONNECTION", "[MOCK] Memulai runtime bot CUYARA Core (simulasi UI)...");
		if (this.info.sessionExists) {
			this.emitStatus("CONNECTED", {
				connectedPhone: this.info.connectedPhone ?? "6281200000000",
				connectedName: this.info.connectedName ?? "Mock Preview Device",
				connectedJid: this.info.connectedJid ?? "6281200000000@s.whatsapp.net"
			});
			this.pushLog("WARN", "CONNECTION", "[MOCK] Sesi simulasi tersambung kembali (hanya preview UI, bukan koneksi Baileys nyata).");
			return;
		}
		const mockQr = `MOCK_QR_PREVIEW:${Date.now()}:NOT_REAL_WHATSAPP`;
		this.emitQr(mockQr);
		this.emitStatus("QR_REQUIRED");
		this.pushLog("INFO", "CONNECTION", "[MOCK] QR Pairing preview diterbitkan. Pada Android runtime nyata, string QR berasal dari Baileys socket.");
	}
	async stopBot() {
		this.emitQr(null);
		this.emitStatus("DISCONNECTED", { lastPairingCode: null });
		this.pushLog("INFO", "CONNECTION", `[MOCK] Runtime bot dihentikan. Sesi auth tidak dihapus (sessionExists=${String(this.info.sessionExists)}).`);
	}
	async reconnectBot() {
		this.emitStatus("RECONNECTING");
		this.pushLog("INFO", "CONNECTION", "[MOCK] Menjalankan siklus reconnect tanpa menghapus sesi...");
		if (this.info.sessionExists) {
			this.emitStatus("CONNECTED");
			this.pushLog("WARN", "CONNECTION", "[MOCK] Reconnect simulasi selesai (status preview UI).");
		} else {
			const mockQr = `MOCK_QR_RECONNECT:${Date.now()}:NOT_REAL_WHATSAPP`;
			this.emitQr(mockQr);
			this.emitStatus("QR_REQUIRED");
			this.pushLog("INFO", "CONNECTION", "[MOCK] Belum ada sesi tersimpan; menunggu QR pairing.");
		}
	}
	async requestPairingCode(phoneNumber) {
		if (this.pairingRequestInFlight) {
			const msg = this.config.language === "id" ? "Permintaan Pairing Code masih diproses untuk akun ini." : "A Pairing Code request is already in progress for this account.";
			throw new Error(msg);
		}
		const validation = validateWhatsAppPhoneInput(phoneNumber, this.config.language);
		if (!validation.valid) {
			const errMsg = validation.reason || (this.config.language === "id" ? "Nomor WhatsApp tidak valid." : "Invalid WhatsApp phone number.");
			this.pushLog("ERROR", "CONNECTION", errMsg);
			throw new Error(errMsg);
		}
		if (this.info.connectionState === "CONNECTED" && this.info.sessionExists) {
			const msg = this.config.language === "id" ? "Sesi WhatsApp sudah terhubung. Hapus sesi terlebih dahulu untuk pairing baru." : "WhatsApp session already connected. Delete session first to re-pair.";
			throw new Error(msg);
		}
		this.pairingRequestInFlight = true;
		try {
			const normalized = validation.digits;
			const code = generateDeterministicMockCode(normalized, Date.now());
			this.emitQr(null);
			this.emitStatus("PAIRING_CODE_REQUIRED", {
				lastPairingCode: code,
				connectedPhone: normalized,
				lastError: null
			});
			const masked = formatPhoneWithSensor(normalized, this.config.sensorNomor);
			this.pushLog("INFO", "CONNECTION", `[MOCK] Pairing code preview dibuat untuk ${masked} (kode bukan dari server WhatsApp nyata).`);
			return code;
		} finally {
			this.pairingRequestInFlight = false;
		}
	}
	receiveQr(listener) {
		this.qrListeners.add(listener);
		return () => {
			this.qrListeners.delete(listener);
		};
	}
	receiveConnectionStatus(listener) {
		this.statusListeners.add(listener);
		return () => {
			this.statusListeners.delete(listener);
		};
	}
	receiveBotLog(listener) {
		this.logListeners.add(listener);
		return () => {
			this.logListeners.delete(listener);
		};
	}
	async updateBotConfig(patch) {
		this.config = {
			...this.config,
			...patch,
			emojis: patch.emojis ? [...patch.emojis] : [...this.config.emojis],
			blackList: patch.blackList ? [...patch.blackList] : [...this.config.blackList],
			whiteList: patch.whiteList ? [...patch.whiteList] : [...this.config.whiteList],
			priorityNumbers: patch.priorityNumbers ? [...patch.priorityNumbers] : [...this.config.priorityNumbers ?? []]
		};
		this.pushLog("INFO", "SYSTEM", `[MOCK] Konfigurasi diperbarui (lang=${this.config.language}, autoRead=${this.config.autoReadStatus}, autoLike=${this.config.autoLikeStatus}, downloadMedia=${this.config.downloadMediaStatus}, sensorNomor=${this.config.sensorNomor}, antiTelpon=${this.config.antiTelpon}, autoKick=${this.config.autoKickStory}, viewOnce=${this.config.viewOnce}, antiDelete=${String(this.config.antiDeleteMessage)}, antiEdit=${String(this.config.antiEditMessage)}).`);
		return this.getBotConfig();
	}
	async getBotConfig() {
		return {
			...this.config,
			emojis: [...this.config.emojis],
			blackList: [...this.config.blackList],
			whiteList: [...this.config.whiteList],
			priorityNumbers: [...this.config.priorityNumbers ?? []]
		};
	}
	async getContacts() {
		return this.contacts.map((c) => ({ ...c }));
	}
	async syncContacts() {
		const now = Date.now();
		this.contacts = this.contacts.map((c) => ({
			...c,
			lastSyncedAtMs: now
		}));
		this.pushLog("SUCCESS", "CONTACTS", `[MOCK] Sinkronisasi kontak selesai: ${this.contacts.length} kontak tersedia untuk #listkontak.`);
		return this.getContacts();
	}
	async getBotInfo() {
		return this.cloneInfo();
	}
	async deleteSession() {
		this.emitQr(null);
		this.emitStatus("LOGGED_OUT", {
			sessionExists: false,
			connectedPhone: null,
			connectedName: null,
			connectedJid: null,
			lastPairingCode: null,
			lastError: null
		});
		this.pushLog("WARN", "CONNECTION", "[MOCK] Sesi WhatsApp dihapus secara eksplisit oleh operator (auth_info dibersihkan). Pairing ulang diperlukan.");
	}
	async postStory(payload) {
		const cleanTargets = payload.targetNumbers.map((n) => normalizePhoneNumberInput(n)).filter((n) => n.length >= 6);
		const targetSuffix = cleanTargets.length > 0 ? ` | ${cleanTargets.join(", ")}` : "";
		const textPart = payload.text.trim();
		const commandPreview = payload.type === "TEXT" ? `#poststory ${textPart}${targetSuffix}`.trim() : `#poststory${textPart ? ` ${textPart}` : ""}${targetSuffix} [${payload.type}${payload.mediaFileName ? `: ${payload.mediaFileName}` : ""}]`;
		if (payload.type === "TEXT" && !textPart) throw new Error(this.config.language === "id" ? "Isi teks story wajib diisi untuk Post Story teks." : "Story text is required for text story posting.");
		if (payload.type !== "TEXT" && !payload.mediaFileName) throw new Error(this.config.language === "id" ? "Pilih atau lampirkan file media (foto/video/audio) terlebih dahulu." : "Select or attach a media file (image/video/audio) first.");
		const nextStats = {
			...this.info.stats,
			storiesPosted: this.info.stats.storiesPosted + 1
		};
		this.emitStatus(this.info.connectionState, { stats: nextStats });
		const targetDesc = cleanTargets.length > 0 ? `${cleanTargets.length} kontak tertentu` : "semua kontak tersinkron";
		this.pushLog("INFO", "POST_STORY", `[MOCK] Antrean #poststory (${payload.type}) ke ${targetDesc}: ${commandPreview}`);
		return {
			accepted: true,
			isMock: true,
			commandPreview,
			message: this.config.language === "id" ? `[MOCK PREVIEW] Perintah ${payload.type} story disiapkan (${targetDesc}). Pengiriman nyata dieksekusi oleh Baileys di Android runtime.` : `[MOCK PREVIEW] ${payload.type} story payload prepared (${targetDesc}). Live upload executes via Baileys on Android runtime.`
		};
	}
	async executeBotCommand(commandText) {
		const trimmed = commandText.trim();
		if (!trimmed) return {
			ok: false,
			command: "",
			output: "Empty command."
		};
		const basePrefixes = this.config.commandPrefixes?.length ? this.config.commandPrefixes : [
			"#",
			".",
			"!",
			"/"
		];
		const customPrefix = String(this.config.customCommandPrefix ?? "").replace(/\s+/g, "").trim();
		const prefixes = Array.from(new Set(customPrefix ? [...basePrefixes, customPrefix] : basePrefixes)).sort((a, b) => b.length - a.length);
		const triggerMode = this.config.commandTriggerMode ?? "PREFIX_OPTIONAL";
		const caseInsensitive = this.config.commandCaseInsensitive !== false;
		const trimmedCompare = caseInsensitive ? trimmed.toLowerCase() : trimmed;
		const matchedPrefix = prefixes.find((p) => trimmedCompare.startsWith(caseInsensitive ? p.toLowerCase() : p));
		let cmdName = "";
		let argsText = "";
		if (matchedPrefix) {
			const withoutPrefix = trimmed.slice(matchedPrefix.length).trim();
			const spaceIdx = withoutPrefix.search(/\s/);
			const rawCmd = spaceIdx === -1 ? withoutPrefix : withoutPrefix.slice(0, spaceIdx);
			cmdName = caseInsensitive ? rawCmd.toLowerCase() : rawCmd;
			argsText = spaceIdx !== -1 ? withoutPrefix.slice(spaceIdx + 1).trim() : "";
		} else if (triggerMode === "PREFIX_OPTIONAL") {
			const spaceIdx = trimmed.search(/\s/);
			const rawCmd = spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx);
			if (rawCmd.length >= 2 && (caseInsensitive || rawCmd === rawCmd.toLowerCase())) {
				const cand = caseInsensitive ? rawCmd.toLowerCase() : rawCmd;
				if ([
					"menu",
					"help",
					"bantuan",
					"lang",
					"bahasa",
					"listkontak",
					"contacts",
					"poststory",
					"sticker",
					"stiker",
					"jadwal",
					"schedule"
				].includes(cand)) {
					cmdName = cand;
					argsText = spaceIdx !== -1 ? trimmed.slice(spaceIdx + 1).trim() : "";
				}
			}
		}
		if (cmdName === "menu" || cmdName === "help" || cmdName === "bantuan") {
			const menuText = this.config.language === "id" ? [
				"=== MENU CUYARA CORE (PREVIEW) ===",
				`1. Auto Read Status: ${this.config.autoReadStatus ? "ON" : "OFF"}`,
				`2. Auto Like Status: ${this.config.autoLikeStatus ? "ON" : "OFF"} (${this.config.emojis.join(" ")})`,
				`3. Download Media Status: ${this.config.downloadMediaStatus ? "ON" : "OFF"}`,
				`4. Sensor Nomor: ${this.config.sensorNomor ? "ON" : "OFF"}`,
				`5. Anti-Telpon: ${this.config.antiTelpon ? "ON" : "OFF"}`,
				`6. Auto Kick Story Grup: ${this.config.autoKickStory ? "ON" : "OFF"}`,
				`7. View Once: ${this.config.viewOnce ? "ON" : "OFF"}`,
				`8. Bahasa (#lang id/en): ${this.config.language.toUpperCase()}`,
				"Perintah: #menu | menu | help | bantuan | #lang id | #lang en | #poststory | #listkontak [nama/nomor]"
			].join("\n") : [
				"=== CUYARA CORE MENU (PREVIEW) ===",
				`1. Auto Read Status: ${this.config.autoReadStatus ? "ON" : "OFF"}`,
				`2. Auto Like Status: ${this.config.autoLikeStatus ? "ON" : "OFF"} (${this.config.emojis.join(" ")})`,
				`3. Download Media Status: ${this.config.downloadMediaStatus ? "ON" : "OFF"}`,
				`4. Number Masking: ${this.config.sensorNomor ? "ON" : "OFF"}`,
				`5. Anti-Call: ${this.config.antiTelpon ? "ON" : "OFF"}`,
				`6. Auto Kick Group Story: ${this.config.autoKickStory ? "ON" : "OFF"}`,
				`7. View Once: ${this.config.viewOnce ? "ON" : "OFF"}`,
				`8. Language (#lang id/en): ${this.config.language.toUpperCase()}`,
				"Commands: #menu | menu | help | bantuan | #lang id | #lang en | #poststory | #listkontak [name/number]"
			].join("\n");
			this.pushLog("INFO", "COMMAND", `[MOCK] Command dieksekusi: ${trimmed}`);
			return {
				ok: true,
				command: trimmed,
				output: menuText
			};
		}
		if (cmdName === "lang" || cmdName === "bahasa") {
			const arg = argsText.toLowerCase();
			if (arg === "id" || arg === "en") {
				await this.updateBotConfig({ language: arg });
				const msg = arg === "id" ? "Bahasa bot diubah ke Indonesia (id)." : "Bot language switched to English (en).";
				this.pushLog("INFO", "COMMAND", `[MOCK] ${trimmed} -> ${msg}`);
				return {
					ok: true,
					command: trimmed,
					output: msg
				};
			}
			return {
				ok: false,
				command: trimmed,
				output: "Usage: #lang id | #lang en"
			};
		}
		if (cmdName === "listkontak" || cmdName === "contacts") {
			const query = argsText.toLowerCase();
			const matched = query ? this.contacts.filter((c) => c.name.toLowerCase().includes(query) || c.phoneNumber.includes(query) || c.notify && c.notify.toLowerCase().includes(query)) : this.contacts;
			const lines = matched.length === 0 ? ["Tidak ada kontak yang cocok."] : [`Total kontak tersinkron: ${this.contacts.length} (cocok: ${matched.length})`, ...matched.map((c, i) => `${i + 1}. ${c.name} (${formatPhoneWithSensor(c.phoneNumber, this.config.sensorNomor)})`)];
			this.pushLog("INFO", "COMMAND", `[MOCK] Command ${trimmed} -> ${matched.length} hasil.`);
			return {
				ok: true,
				command: trimmed,
				output: lines.join("\n")
			};
		}
		if (cmdName === "poststory") {
			const [textPart, targetsPart] = argsText.split("|").map((s) => s.trim());
			const targets = targetsPart ? targetsPart.split(",").map((t) => t.trim()).filter(Boolean) : [];
			return {
				ok: true,
				command: trimmed,
				output: (await this.postStory({
					type: "TEXT",
					text: textPart || "Status dari perintah #poststory",
					targetNumbers: targets
				})).message
			};
		}
		if (cmdName === "sticker" || cmdName === "stiker") {
			this.pushLog("INFO", "COMMAND", `[MOCK] Command dieksekusi: ${trimmed}`);
			return {
				ok: true,
				command: trimmed,
				output: this.config.language === "id" ? "🎨 Sticker Maker (#s / sticker / stiker): kirim atau balas foto/video/GIF dengan caption *sticker* di WhatsApp untuk mengubahnya menjadi stiker." : "🎨 Sticker Maker (#s / sticker): send or reply to an image/video/GIF with caption *sticker* on WhatsApp."
			};
		}
		if (cmdName === "jadwal" || cmdName === "schedule") {
			this.pushLog("INFO", "COMMAND", `[MOCK] Command dieksekusi: ${trimmed}`);
			return {
				ok: true,
				command: trimmed,
				output: this.config.language === "id" ? "🗓️ Smart Scheduler (#jadwal / jadwal): gunakan *#jadwal 20:00 628xxx Pesan* atau kelola di menu Personal Tools → Message Scheduler." : "🗓️ Smart Scheduler (#jadwal / schedule): use *#jadwal 20:00 628xxx Message* or manage in Personal Tools → Message Scheduler."
			};
		}
		this.pushLog("WARN", "COMMAND", `[MOCK] Perintah tidak dikenal: ${trimmed}`);
		return {
			ok: false,
			command: trimmed,
			output: this.config.language === "id" ? `Perintah "${trimmed}" tidak dikenal. Gunakan #menu, #lang id/en, #listkontak, atau #poststory.` : `Unknown command "${trimmed}". Try #menu, #lang id/en, #listkontak, or #poststory.`
		};
	}
	async getCapturedMedia() {
		return [...this.capturedMedia];
	}
	simulateMockHandshake(phoneInput = "6281234567890", displayName = "Mock Preview Device") {
		const normalized = normalizePhoneNumberInput(phoneInput) || "6281234567890";
		this.emitQr(null);
		this.emitStatus("CONNECTED", {
			sessionExists: true,
			connectedPhone: normalized,
			connectedName: displayName,
			connectedJid: `${normalized}@s.whatsapp.net`,
			lastPairingCode: null,
			lastError: null
		});
		this.pushLog("SUCCESS", "CONNECTION", `[MOCK SIMULATOR] Status diubah ke CONNECTED (${formatPhoneWithSensor(normalized, this.config.sensorNomor)}). Ini hanya simulasi UI, bukan WhatsApp nyata.`);
	}
	simulateMockIncomingStory() {
		const contact = this.contacts[Math.floor(Math.random() * this.contacts.length)];
		const phoneDisplay = formatPhoneWithSensor(contact.phoneNumber, this.config.sensorNomor);
		const inBlacklist = this.config.blackList.some((b) => normalizePhoneNumberInput(b) === contact.phoneNumber);
		const whitelistActive = this.config.whiteList.length > 0;
		const inWhitelist = this.config.whiteList.some((w) => normalizePhoneNumberInput(w) === contact.phoneNumber);
		if (inBlacklist) {
			this.pushLog("INFO", "STORY", `[MOCK] Story dari ${contact.name} (${phoneDisplay}) diabaikan karena masuk Blacklist.`);
			return;
		}
		if (whitelistActive && !inWhitelist) {
			this.pushLog("INFO", "STORY", `[MOCK] Story dari ${contact.name} (${phoneDisplay}) diabaikan karena tidak ada di Whitelist.`);
			return;
		}
		if (!this.config.autoReadStatus) {
			this.pushLog("INFO", "STORY", `[MOCK] Story dari ${contact.name} (${phoneDisplay}) terdeteksi, Auto Read Status sedang OFF.`);
			return;
		}
		const nextStats = {
			...this.info.stats,
			storiesRead: this.info.stats.storiesRead + 1
		};
		let extra = "";
		if (this.config.autoLikeStatus && this.config.emojis.length > 0) {
			const emoji = this.config.emojis[Math.floor(Math.random() * this.config.emojis.length)] ?? "❤️";
			nextStats.storiesLiked += 1;
			extra += ` · Like ${emoji}`;
		}
		if (this.config.downloadMediaStatus) {
			nextStats.mediaDownloaded += 1;
			const item = {
				id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
				senderJid: contact.jid,
				senderName: contact.name,
				kind: "IMAGE",
				source: "STATUS_STORY",
				fileName: `story_${contact.phoneNumber.slice(-4)}_${Date.now().toString().slice(-5)}.jpg`,
				mimeType: "image/jpeg",
				sizeLabel: "248 KB",
				caption: `Simulasi media status dari ${contact.name}`,
				capturedAtMs: Date.now(),
				localRelativePath: `downloads/status/${contact.phoneNumber}/story.jpg`
			};
			this.capturedMedia = [item, ...this.capturedMedia].slice(0, 50);
			extra += ` · Media diunduh (${item.fileName})`;
		}
		this.emitStatus(this.info.connectionState, { stats: nextStats });
		this.pushLog("SUCCESS", "STORY", `[MOCK] Auto Read Status: ${contact.name} (${phoneDisplay})${extra}.`);
	}
	simulateMockIncomingCall() {
		const phoneDisplay = formatPhoneWithSensor(this.contacts[0].phoneNumber, this.config.sensorNomor);
		if (!this.config.antiTelpon) {
			this.pushLog("INFO", "CALL", `[MOCK] Panggilan masuk dari ${phoneDisplay} terdeteksi (Anti-Telpon OFF).`);
			return;
		}
		const nextStats = {
			...this.info.stats,
			callsRejected: this.info.stats.callsRejected + 1
		};
		this.emitStatus(this.info.connectionState, { stats: nextStats });
		this.pushLog("WARN", "CALL", `[MOCK] Anti-Telpon aktif: panggilan masuk dari ${phoneDisplay} ditolak otomatis.`);
	}
	simulateMockGroupStoryTag() {
		const contact = this.contacts[2];
		const phoneDisplay = formatPhoneWithSensor(contact.phoneNumber, this.config.sensorNomor);
		if (!this.config.autoKickStory) {
			this.pushLog("INFO", "GROUP", `[MOCK] Tag grup di story oleh ${phoneDisplay} terdeteksi (Auto Kick Story Grup OFF).`);
			return;
		}
		const nextStats = {
			...this.info.stats,
			groupKicks: this.info.stats.groupKicks + 1
		};
		this.emitStatus(this.info.connectionState, { stats: nextStats });
		this.pushLog("WARN", "GROUP", `[MOCK] Auto Kick Story Grup: ${contact.name} (${phoneDisplay}) ditandai untuk dikeluarkan karena tag grup di story.`);
	}
	simulateMockViewOnce() {
		const contact = this.contacts[1];
		const phoneDisplay = formatPhoneWithSensor(contact.phoneNumber, this.config.sensorNomor);
		if (!this.config.viewOnce) {
			this.pushLog("INFO", "VIEW_ONCE", `[MOCK] Pesan View Once dari ${phoneDisplay} diterima (fitur View Once OFF).`);
			return;
		}
		const nextStats = {
			...this.info.stats,
			viewOnceCaptured: this.info.stats.viewOnceCaptured + 1
		};
		const item = {
			id: `vo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
			senderJid: contact.jid,
			senderName: contact.name,
			kind: "VIDEO",
			source: "VIEW_ONCE",
			fileName: `viewonce_${contact.phoneNumber.slice(-4)}_${Date.now().toString().slice(-5)}.mp4`,
			mimeType: "video/mp4",
			sizeLabel: "1.1 MB",
			caption: `Simulasi View Once dari ${contact.name}`,
			capturedAtMs: Date.now(),
			localRelativePath: `downloads/viewonce/${contact.phoneNumber}/media.mp4`
		};
		this.capturedMedia = [item, ...this.capturedMedia].slice(0, 50);
		this.emitStatus(this.info.connectionState, { stats: nextStats });
		this.pushLog("SUCCESS", "VIEW_ONCE", `[MOCK] View Once diekstrak dari ${contact.name} (${phoneDisplay}): ${item.fileName}.`);
	}
};
/**
* Checks for an injected Android native WebView bridge (`window.AndroidBotBridge`),
* otherwise connects to the real Node.js + Baileys 7.0.2 backend via `/api/bot/*` and `/ws/bot`.
* Explicit `?mock=1` activates MockAutoReadStoryBridge for isolated UI testing.
*/
function createBotRuntimeBridge() {
	if (typeof window !== "undefined" && window.AndroidBotBridge && typeof window.AndroidBotBridge.startBot === "function" && typeof window.AndroidBotBridge.stopBot === "function" && typeof window.AndroidBotBridge.getBotInfo === "function") return {
		bridge: window.AndroidBotBridge,
		isMock: false,
		mockController: null
	};
	if (!(typeof window === "undefined" || new URLSearchParams(window.location.search).get("mock") === "1")) return {
		bridge: new WebBackendBotBridge(),
		isMock: false,
		mockController: null
	};
	const mock = new MockAutoReadStoryBridge("id");
	return {
		bridge: mock,
		isMock: true,
		mockController: mock
	};
}
// src/core/controlApiClient.ts
var currentActiveBotId = "default";
var currentBotContextEpoch = 1;
var activeBusinessRole = "OWNER";
var inFlightControlGets = /* @__PURE__ */ new Map();
function setActiveBusinessRole(role) {
	activeBusinessRole = role;
}
function getActiveBusinessRole() {
	return activeBusinessRole;
}
function isAuxiliaryTelemetryEndpoint(pathOnly) {
	return pathOnly === "/api/bot/plugins/registry" || pathOnly === "/api/bot/monitor" || pathOnly === "/api/bot/analytics";
}
function resolveRequestTimeoutMs(url, explicitTimeoutMs) {
	if (typeof explicitTimeoutMs === "number" && Number.isFinite(explicitTimeoutMs) && explicitTimeoutMs > 0) return explicitTimeoutMs;
	const pathOnly = url.split("?")[0] ?? url;
	if (pathOnly === "/api/bot/pairing-code" || /^\/api\/bots\/[^/]+\/pairing-code$/.test(pathOnly)) return 6e4;
	if (isGeminiOrAiEndpoint(url) || url.startsWith("/api/business/ai/") || url.startsWith("/api/business/campaigns/") || url.startsWith("/api/bot/pdf/") || url.startsWith("/api/bot/media/sticker-audio") || url.startsWith("/api/bot/backups/") || url.startsWith("/api/bot/migration/")) return 45e3;
	if (isAuxiliaryTelemetryEndpoint(pathOnly)) return 1e4;
	return 15e3;
}
function resolveMaxAttempts(url, allowRetry, explicitMaxAttempts) {
	if (typeof explicitMaxAttempts === "number" && Number.isFinite(explicitMaxAttempts) && explicitMaxAttempts >= 1) return Math.floor(explicitMaxAttempts);
	if (!allowRetry) return 1;
	if (isAuxiliaryTelemetryEndpoint(url.split("?")[0] ?? url)) return 2;
	return 3;
}
function isBotScopedPath(url) {
	return url.startsWith("/api/bot/") || url === "/api/bot";
}
function hasCustomHeaders(headers) {
	if (!headers) return false;
	if (headers instanceof Headers) {
		let count = 0;
		headers.forEach(() => {
			count += 1;
		});
		return count > 0;
	}
	if (Array.isArray(headers)) return headers.length > 0;
	return Object.keys(headers).length > 0;
}
async function sleepWithAbort(ms, signal) {
	if (signal?.aborted) throw normalizeAbortReason(signal.reason, "Permintaan dibatalkan sebelum retry.");
	await new Promise((resolve, reject) => {
		const onAbort = () => {
			clearTimeout(timer);
			reject(normalizeAbortReason(signal?.reason, "Permintaan dibatalkan saat menunggu retry."));
		};
		const timer = setTimeout(() => {
			signal?.removeEventListener("abort", onAbort);
			resolve();
		}, ms);
		signal?.addEventListener("abort", onAbort, { once: true });
	});
}
async function awaitSharedControlGet(entry, externalSignal) {
	if (externalSignal?.aborted) throw normalizeAbortReason(externalSignal.reason, "Permintaan dibatalkan oleh pemanggil.");
	entry.waiters += 1;
	if (!externalSignal) try {
		return await entry.promise;
	} finally {
		entry.waiters = Math.max(0, entry.waiters - 1);
		entry.cleanup();
	}
	return await new Promise((resolve, reject) => {
		let settled = false;
		const onExternalAbort = () => {
			if (settled) return;
			settled = true;
			externalSignal.removeEventListener("abort", onExternalAbort);
			entry.waiters = Math.max(0, entry.waiters - 1);
			const abortErr = normalizeAbortReason(externalSignal.reason, "Permintaan dibatalkan karena perubahan lifecycle.");
			if (entry.waiters <= 0 && !entry.controller.signal.aborted) entry.controller.abort(abortErr);
			entry.cleanup();
			reject(abortErr);
		};
		externalSignal.addEventListener("abort", onExternalAbort, { once: true });
		entry.promise.then((value) => {
			if (settled) return;
			settled = true;
			externalSignal.removeEventListener("abort", onExternalAbort);
			entry.waiters = Math.max(0, entry.waiters - 1);
			entry.cleanup();
			resolve(value);
		}, (err) => {
			if (settled) return;
			settled = true;
			externalSignal.removeEventListener("abort", onExternalAbort);
			entry.waiters = Math.max(0, entry.waiters - 1);
			entry.cleanup();
			reject(err);
		});
	});
}
async function executeControlApiRequest(params) {
	const { url, fetchInit, allowAuth401, requestBotId, requestEpoch, scopedToBot, requestRole, timeoutMs, maxAttempts, allowRetry, lifecycleSignal } = params;
	for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
		if (lifecycleSignal?.aborted) throw normalizeAbortReason(lifecycleSignal.reason, "Permintaan dibatalkan oleh pemanggil.");
		if (scopedToBot && requestEpoch !== currentBotContextEpoch) throw new StaleBotContextError(requestBotId, currentActiveBotId);
		const correlationId = createCorrelationId("ctrl");
		const attemptController = new AbortController();
		let timedOut = false;
		const onLifecycleAbort = () => {
			const reason = normalizeAbortReason(lifecycleSignal?.reason, "Permintaan dibatalkan karena perubahan lifecycle.");
			attemptController.abort(reason);
		};
		if (lifecycleSignal) {
			if (lifecycleSignal.aborted) throw normalizeAbortReason(lifecycleSignal.reason, "Permintaan dibatalkan karena perubahan lifecycle.");
			lifecycleSignal.addEventListener("abort", onLifecycleAbort, { once: true });
		}
		const timer = setTimeout(() => {
			timedOut = true;
			attemptController.abort(createTimeoutAbortReason(url, timeoutMs));
		}, timeoutMs);
		try {
			const res = await fetch(getApiUrl(url), {
				...fetchInit,
				credentials: fetchInit.credentials ?? "include",
				signal: attemptController.signal,
				headers: {
					"Content-Type": "application/json",
					"x-bot-id": requestBotId,
					"x-business-role": requestRole,
					"x-cuyara-request-id": correlationId,
					...getAuthHeaders(),
					...fetchInit.headers ?? {}
				}
			});
			const text = await res.text();
			let data = null;
			try {
				data = text ? JSON.parse(text) : null;
			} catch {
				data = { error: text };
			}
			if (scopedToBot && requestEpoch !== currentBotContextEpoch) throw new StaleBotContextError(requestBotId, currentActiveBotId);
			if (!res.ok) {
				const errObj = data && typeof data === "object" ? data : null;
				const errCode = typeof errObj?.code === "string" ? errObj.code : "";
				const errDomainHint = typeof errObj?.errorDomain === "string" ? errObj.errorDomain : "";
				const errMsg = typeof errObj?.error === "string" ? errObj.error : `HTTP ${res.status}`;
				const classified = classifyApiFailure({
					endpoint: url,
					httpStatus: res.status,
					code: errCode,
					errorDomain: errDomainHint,
					message: errMsg,
					localRuntimeState: getLocalRuntimeStatus()?.state ?? null,
					correlationId
				});
				if (res.status === 401 && !allowAuth401 && classified.domain === "AUTH") {
					if (errCode === "OWNER_LOCKED") notifyOwnerLocked();
					else if (errCode === "DASHBOARD_TOKEN_REQUIRED") notifyDashboardTokenInvalid(errMsg);
					else if (errCode === "REMOTE_TOKEN_REQUIRED" || errCode === "REMOTE_TOKEN_INVALID") notifyRemoteTokenInvalid(errMsg);
					else notifyUnauthorized();
				} else if (res.status === 403 && errCode === "OWNER_REAUTH_REQUIRED") notifyOwnerReauthRequired(errMsg);
				else if (res.status === 403 && errCode === "REMOTE_DISABLED" && !allowAuth401) notifyRemoteTokenInvalid(errMsg);
				if (classified.domain === "BACKEND" && classified.affectsBackendReachability) backendReliability.markUnavailable({
					endpoint: url,
					category: classified.category,
					httpStatus: res.status,
					correlationId,
					message: classified.userMessage
				});
				else backendReliability.recordNonFatalFailure({
					domain: classified.domain,
					category: classified.category,
					endpoint: url,
					httpStatus: res.status,
					correlationId,
					message: classified.userMessage
				});
				if (allowRetry && classified.retryable && attempt + 1 < maxAttempts) {
					await sleepWithAbort(computeBackoffDelayMs(attempt, 300, 1800), lifecycleSignal);
					continue;
				}
				throw new CuyaraClassifiedError({
					message: classified.userMessage,
					domain: classified.domain,
					category: classified.category,
					httpStatus: res.status,
					code: errCode || classified.category,
					correlationId,
					retryable: classified.retryable,
					endpoint: url
				});
			}
			backendReliability.markReady();
			return data;
		} catch (err) {
			if (err instanceof StaleBotContextError || err instanceof CuyaraClassifiedError) throw err;
			if (scopedToBot && requestEpoch !== currentBotContextEpoch) throw new StaleBotContextError(requestBotId, currentActiveBotId);
			if (!timedOut && (Boolean(lifecycleSignal?.aborted) || isLifecycleAbortError(attemptController.signal.reason) || isLifecycleAbortError(err))) throw normalizeAbortReason(lifecycleSignal?.aborted ? lifecycleSignal.reason : err, "Permintaan dibatalkan karena perubahan lifecycle.");
			const effectiveTimeout = timedOut || isTimeoutAbortError(attemptController.signal.reason) || isTimeoutAbortError(err);
			const isNetworkErr = !effectiveTimeout && err instanceof TypeError;
			const errMessage = effectiveTimeout ? createTimeoutAbortReason(url, timeoutMs).message : err instanceof Error ? err.message : void 0;
			const classified = classifyApiFailure({
				endpoint: url,
				timedOut: effectiveTimeout,
				networkError: isNetworkErr,
				message: errMessage,
				localRuntimeState: getLocalRuntimeStatus()?.state ?? null,
				correlationId
			});
			if (classified.affectsBackendReachability) backendReliability.markUnavailable({
				endpoint: url,
				category: classified.category,
				httpStatus: null,
				correlationId,
				message: classified.userMessage
			});
			else backendReliability.recordNonFatalFailure({
				domain: classified.domain,
				category: classified.category,
				endpoint: url,
				httpStatus: null,
				correlationId,
				message: classified.userMessage
			});
			if (allowRetry && classified.retryable && attempt + 1 < maxAttempts) {
				await sleepWithAbort(computeBackoffDelayMs(attempt, 300, 1800), lifecycleSignal);
				continue;
			}
			throw new CuyaraClassifiedError({
				message: classified.userMessage,
				domain: classified.domain,
				category: classified.category,
				httpStatus: null,
				code: classified.category,
				correlationId,
				retryable: classified.retryable,
				endpoint: url
			});
		} finally {
			clearTimeout(timer);
			lifecycleSignal?.removeEventListener("abort", onLifecycleAbort);
		}
	}
	throw new CuyaraClassifiedError({
		message: "Permintaan gagal diproses.",
		domain: "BACKEND",
		category: "BACKEND_UNREACHABLE",
		endpoint: url
	});
}
async function apiJson(url, init, allowAuth401 = false) {
	const { timeoutMs: explicitTimeoutMs, maxAttempts: explicitMaxAttempts, idempotent: explicitIdempotent, signal: externalSignal, ...fetchInit } = init ?? {};
	if (externalSignal?.aborted) throw normalizeAbortReason(externalSignal.reason, "Permintaan dibatalkan sebelum dikirim.");
	const isHealthCheck = url === "/api/health" || url.startsWith("/api/health?");
	const method = String(fetchInit.method ?? "GET").toUpperCase();
	const allowRetry = isIdempotentRequest(method, url, explicitIdempotent);
	const requestBotId = currentActiveBotId;
	const requestEpoch = currentBotContextEpoch;
	const requestRole = activeBusinessRole;
	const scopedToBot = isBotScopedPath(url);
	if (!isHealthCheck) {
		if (!backendReliability.getSnapshot().ready || isLocalEmbeddedAndroidMode() && !isLocalEmbeddedRuntimeReady()) {
			const readyRes = await backendReliability.waitForReady({ timeoutMs: 8e3 });
			if (!readyRes.ok) {
				const msg = isLocalEmbeddedAndroidMode() ? getLocalEmbeddedUnavailableError().message : readyRes.errorMessage || "Backend Node.js belum siap menerima permintaan.";
				throw new CuyaraClassifiedError({
					message: msg,
					domain: "BACKEND",
					category: readyRes.errorCategory ?? "BACKEND_STARTING",
					httpStatus: readyRes.httpStatus ?? null,
					retryable: true,
					endpoint: url
				});
			}
			if (externalSignal?.aborted) throw normalizeAbortReason(externalSignal.reason, "Permintaan dibatalkan saat menunggu backend siap.");
		}
	}
	const timeoutMs = resolveRequestTimeoutMs(url, explicitTimeoutMs);
	const maxAttempts = resolveMaxAttempts(url, allowRetry, explicitMaxAttempts);
	if (method === "GET" && fetchInit.body === void 0 && !hasCustomHeaders(fetchInit.headers) && !isHealthCheck) {
		const dedupeKey = `${requestBotId}::${requestEpoch}::${requestRole}::${`${getSessionToken() ?? ""}|${getOwnerToken() ?? ""}|${getRemoteToken() ?? ""}|${getDashboardToken() ?? ""}`}::${timeoutMs}::${maxAttempts}::${allowAuth401 ? "1" : "0"}::${url}`;
		const existing = inFlightControlGets.get(dedupeKey);
		if (existing && !existing.settled && !existing.controller.signal.aborted) return awaitSharedControlGet(existing, externalSignal ?? void 0);
		const sharedController = new AbortController();
		const entry = {
			dedupeKey,
			scopedToBot,
			requestBotId,
			controller: sharedController,
			promise: Promise.resolve(void 0),
			waiters: 0,
			settled: false,
			cleanup: () => {
				if (entry.settled || entry.waiters <= 0 && entry.controller.signal.aborted) {
					if (inFlightControlGets.get(dedupeKey) === entry) inFlightControlGets.delete(dedupeKey);
				}
			}
		};
		entry.promise = executeControlApiRequest({
			url,
			fetchInit,
			allowAuth401,
			requestBotId,
			requestEpoch,
			scopedToBot,
			requestRole,
			timeoutMs,
			maxAttempts,
			allowRetry,
			lifecycleSignal: sharedController.signal
		}).finally(() => {
			entry.settled = true;
			if (inFlightControlGets.get(dedupeKey) === entry) inFlightControlGets.delete(dedupeKey);
		});
		inFlightControlGets.set(dedupeKey, entry);
		return awaitSharedControlGet(entry, externalSignal ?? void 0);
	}
	return executeControlApiRequest({
		url,
		fetchInit,
		allowAuth401,
		requestBotId,
		requestEpoch,
		scopedToBot,
		requestRole,
		timeoutMs,
		maxAttempts,
		allowRetry,
		lifecycleSignal: externalSignal ?? void 0
	});
}
var controlApiClient = {
	getPluginRegistry: (options) => apiJson("/api/bot/plugins/registry", options),
	reloadPluginRegistry: () => apiJson("/api/bot/plugins/registry/reload", { method: "POST" }),
	bulkTogglePlugins: (enabled) => apiJson("/api/bot/plugins/registry/bulk", {
		method: "POST",
		body: JSON.stringify({ enabled })
	}),
	togglePlugin: (id, enabled) => apiJson(`/api/bot/plugins/registry/${encodeURIComponent(id)}/toggle`, {
		method: "POST",
		body: JSON.stringify({ enabled })
	}),
	approvePluginForOwner: (id, acceptUntrustedRisk) => apiJson(`/api/bot/plugins/registry/${encodeURIComponent(id)}/approve`, {
		method: "POST",
		body: JSON.stringify({ acceptUntrustedRisk })
	}),
	revokePluginApproval: (id) => apiJson(`/api/bot/plugins/registry/${encodeURIComponent(id)}/revoke`, {
		method: "POST",
		body: JSON.stringify({})
	}),
	updatePluginConfig: (id, config) => apiJson(`/api/bot/plugins/registry/${encodeURIComponent(id)}/config`, {
		method: "PUT",
		body: JSON.stringify({ config })
	}),
	listPluginConfigBackups: (id) => apiJson(`/api/bot/plugins/registry/${encodeURIComponent(id)}/backups`),
	createPluginConfigBackup: (id, reason) => apiJson(`/api/bot/plugins/registry/${encodeURIComponent(id)}/backups`, {
		method: "POST",
		body: JSON.stringify({ reason })
	}),
	rollbackPluginConfig: (id, backupId) => apiJson(`/api/bot/plugins/registry/${encodeURIComponent(id)}/rollback`, {
		method: "POST",
		body: JSON.stringify({ backupId })
	}),
	getPluginReadme: (id) => apiJson(`/api/bot/plugins/registry/${encodeURIComponent(id)}/readme`),
	validateCustomPlugin: (payload) => apiJson("/api/bot/plugins/custom/validate", {
		method: "POST",
		body: JSON.stringify(payload)
	}),
	getCustomPluginSource: (id) => apiJson(`/api/bot/plugins/custom/${encodeURIComponent(id)}/source`),
	installCustomPlugin: (payload) => apiJson("/api/bot/plugins/custom", {
		method: "POST",
		body: JSON.stringify(payload)
	}),
	removeCustomPlugin: (id) => apiJson(`/api/bot/plugins/custom/${encodeURIComponent(id)}`, { method: "DELETE" }),
	getPluginGuideDoc: () => apiJson("/api/bot/docs/plugin-guide"),
	listStickerAudioRecords: () => apiJson("/api/bot/media/sticker-audio"),
	composeStickerAudio: (payload) => apiJson("/api/bot/media/sticker-audio", {
		method: "POST",
		body: JSON.stringify(payload)
	}),
	sendStickerAudioToWhatsApp: (id, targetJid) => apiJson(`/api/bot/media/sticker-audio/${encodeURIComponent(id)}/send`, {
		method: "POST",
		body: JSON.stringify({ targetJid })
	}),
	getLegacyPluginsSnapshot: () => apiJson("/api/bot/plugins"),
	upsertScheduledTask: (task) => apiJson("/api/bot/plugins/scheduler", {
		method: "POST",
		body: JSON.stringify(task)
	}),
	pauseScheduledTask: (id, paused) => apiJson(`/api/bot/plugins/scheduler/${encodeURIComponent(id)}/pause`, {
		method: "POST",
		body: JSON.stringify({ paused })
	}),
	sendScheduledTaskNow: (id) => apiJson(`/api/bot/plugins/scheduler/${encodeURIComponent(id)}/send-now`, { method: "POST" }),
	deleteScheduledTask: (id) => apiJson(`/api/bot/plugins/scheduler/${encodeURIComponent(id)}`, { method: "DELETE" }),
	listPriorityContacts: () => apiJson("/api/bot/priority"),
	upsertPriorityContact: (entry) => apiJson("/api/bot/priority", {
		method: "PUT",
		body: JSON.stringify(entry)
	}),
	removePriorityContact: (phoneNumber) => apiJson(`/api/bot/priority/${encodeURIComponent(phoneNumber)}`, { method: "DELETE" }),
	getForwardingSnapshot: () => apiJson("/api/bot/forwarding"),
	setDefaultForwardTarget: (mode, targetJid) => apiJson("/api/bot/forwarding/default", {
		method: "PUT",
		body: JSON.stringify({
			mode,
			targetJid
		})
	}),
	upsertForwardingRule: (rule) => apiJson("/api/bot/forwarding/rules", {
		method: "POST",
		body: JSON.stringify(rule)
	}),
	deleteForwardingRule: (id) => apiJson(`/api/bot/forwarding/rules/${encodeURIComponent(id)}`, { method: "DELETE" }),
	getPrivateForwarder: (requestInit) => apiJson("/api/bot/private-forwarder", requestInit),
	updatePrivateForwarder: (input) => apiJson("/api/bot/private-forwarder", {
		method: "PUT",
		body: JSON.stringify(input)
	}),
	upsertPrivateForwardDestination: (input) => apiJson("/api/bot/private-forwarder/destinations", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deletePrivateForwardDestination: (id) => apiJson(`/api/bot/private-forwarder/destinations/${encodeURIComponent(id)}`, { method: "DELETE" }),
	testPrivateForwardDestination: (id) => apiJson(`/api/bot/private-forwarder/destinations/${encodeURIComponent(id)}/test`, { method: "POST" }),
	clearPrivateForwardLogs: () => apiJson("/api/bot/private-forwarder/logs", { method: "DELETE" }),
	getWorkflowsSnapshot: () => apiJson("/api/bot/workflows"),
	saveWorkflow: (wf) => apiJson("/api/bot/workflows", {
		method: "POST",
		body: JSON.stringify(wf)
	}),
	duplicateWorkflow: (id) => apiJson(`/api/bot/workflows/${encodeURIComponent(id)}/duplicate`, { method: "POST" }),
	deleteWorkflow: (id) => apiJson(`/api/bot/workflows/${encodeURIComponent(id)}`, { method: "DELETE" }),
	testWorkflowDryRun: (id, sampleCtx) => apiJson(`/api/bot/workflows/${encodeURIComponent(id)}/test`, {
		method: "POST",
		body: JSON.stringify(sampleCtx ?? {})
	}),
	exportWorkflows: () => apiJson("/api/bot/workflows/export"),
	importWorkflows: (payload, mode = "MERGE") => apiJson("/api/bot/workflows/import", {
		method: "POST",
		body: JSON.stringify({
			payload,
			mode
		})
	}),
	listQrRecords: () => apiJson("/api/bot/qr"),
	getQrHostingSettings: () => apiJson("/api/bot/qr/hosting-settings"),
	updateQrHostingSettings: (input) => apiJson("/api/bot/qr/hosting-settings", {
		method: "PUT",
		body: JSON.stringify(input)
	}),
	clearQrHostingCache: () => apiJson("/api/bot/qr/hosting-cache/clear", { method: "POST" }),
	deleteQrHostingKey: () => apiJson("/api/bot/qr/hosting-settings/key", { method: "DELETE" }),
	generateQrFromText: (input) => apiJson("/api/bot/qr/generate", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	generateQrForMedia: (input) => apiJson("/api/bot/qr/media", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	listPdfRecords: () => apiJson("/api/bot/pdf"),
	generatePdfFromImages: (input) => apiJson("/api/bot/pdf/generate", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	generatePdfFromDocument: (input) => apiJson("/api/bot/pdf/document", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	listAlerts: () => apiJson("/api/bot/alerts"),
	upsertAlert: (input) => apiJson("/api/bot/alerts", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteAlert: (id) => apiJson(`/api/bot/alerts/${encodeURIComponent(id)}`, { method: "DELETE" }),
	listMonitors: () => apiJson("/api/bot/monitors"),
	upsertMonitor: (input) => apiJson("/api/bot/monitors", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteMonitor: (phoneNumber) => apiJson(`/api/bot/monitors/${encodeURIComponent(phoneNumber)}`, { method: "DELETE" }),
	listJoinedGroups: () => apiJson("/api/bot/groups"),
	getGroupSettings: () => apiJson("/api/bot/group-settings"),
	updateGroupSettings: (patch) => apiJson("/api/bot/group-settings", {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	listGroupWarnings: (groupJid) => apiJson(groupJid ? `/api/bot/group-warnings?groupJid=${encodeURIComponent(groupJid)}` : "/api/bot/group-warnings"),
	resetGroupWarning: (groupJid, participantJid) => apiJson("/api/bot/group-warnings/reset", {
		method: "POST",
		body: JSON.stringify({
			groupJid,
			participantJid
		})
	}),
	setGroupAnnouncement: (groupJid, mode) => apiJson("/api/bot/group-announcement", {
		method: "POST",
		body: JSON.stringify({
			groupJid,
			mode
		})
	}),
	getSmartResponder: () => apiJson("/api/bot/smart-responder"),
	upsertSmartReplyRule: (input) => apiJson("/api/bot/smart-responder/rules", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteSmartReplyRule: (id) => apiJson(`/api/bot/smart-responder/rules/${encodeURIComponent(id)}`, { method: "DELETE" }),
	updateAfkSettings: (patch) => apiJson("/api/bot/smart-responder/afk", {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	updateBusinessHours: (patch) => apiJson("/api/bot/smart-responder/business-hours", {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	getOpsToolkit: () => apiJson("/api/bot/ops"),
	addCashEntry: (input) => apiJson("/api/bot/ops/cash", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteCashEntry: (id) => apiJson(`/api/bot/ops/cash/${encodeURIComponent(id)}`, { method: "DELETE" }),
	downloadCashCsv: async () => {
		const res = await fetch(getApiUrl("/api/bot/ops/cash/export.csv"), {
			credentials: "include",
			headers: {
				...getAuthHeaders(),
				"x-bot-id": currentActiveBotId
			}
		});
		if (!res.ok) throw new Error("Gagal mengunduh CSV kas.");
		return res.text();
	},
	updateDeviceHealthSettings: (patch) => apiJson("/api/bot/ops/device-health/settings", {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	reportDeviceHealth: (input) => apiJson("/api/bot/ops/device-health/report", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	upsertReminder: (input) => apiJson("/api/bot/ops/reminders", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteReminder: (id) => apiJson(`/api/bot/ops/reminders/${encodeURIComponent(id)}`, { method: "DELETE" }),
	clearReminderConfirmations: (id) => apiJson(`/api/bot/ops/reminders/${encodeURIComponent(id)}/clear`, { method: "POST" }),
	getGeminiAutoReply: () => apiJson("/api/bot/gemini-auto-reply"),
	updateGeminiAutoReply: (patch) => apiJson("/api/bot/gemini-auto-reply", {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	testGeminiAutoReply: (input) => apiJson("/api/bot/gemini-auto-reply/test", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	clearGeminiAutoReplyContext: (remoteJid) => apiJson("/api/bot/gemini-auto-reply/clear-context", {
		method: "POST",
		body: JSON.stringify({ remoteJid })
	}),
	getWebhooksSnapshot: () => apiJson("/api/bot/webhooks"),
	upsertWebhook: (input) => apiJson("/api/bot/webhooks", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteWebhook: (id) => apiJson(`/api/bot/webhooks/${encodeURIComponent(id)}`, { method: "DELETE" }),
	testWebhook: (id) => apiJson(`/api/bot/webhooks/${encodeURIComponent(id)}/test`, { method: "POST" }),
	listProfiles: () => apiJson("/api/bot/profiles"),
	saveProfile: (name, description) => apiJson("/api/bot/profiles", {
		method: "POST",
		body: JSON.stringify({
			name,
			description
		})
	}),
	applyProfile: (id) => apiJson(`/api/bot/profiles/${encodeURIComponent(id)}/apply`, { method: "POST" }),
	deleteProfile: (id) => apiJson(`/api/bot/profiles/${encodeURIComponent(id)}`, { method: "DELETE" }),
	listTemplates: () => apiJson("/api/bot/templates"),
	upsertTemplate: (input) => apiJson("/api/bot/templates", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteTemplate: (id) => apiJson(`/api/bot/templates/${encodeURIComponent(id)}`, { method: "DELETE" }),
	listBroadcasts: () => apiJson("/api/bot/broadcasts"),
	runBroadcast: (input) => apiJson("/api/bot/broadcasts", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	getSecurityLogs: () => apiJson("/api/bot/security"),
	listBackups: () => apiJson("/api/bot/backups"),
	createBackup: () => apiJson("/api/bot/backups", { method: "POST" }),
	restoreBackup: (bundle) => apiJson("/api/bot/backups/restore", {
		method: "POST",
		body: JSON.stringify(bundle)
	}),
	exportEncryptedBackup: (passphrase) => apiJson("/api/bot/backups/encrypted-export", {
		method: "POST",
		body: JSON.stringify({ passphrase })
	}),
	restoreEncryptedBackup: (envelope, passphrase) => apiJson("/api/bot/backups/encrypted-restore", {
		method: "POST",
		body: JSON.stringify({
			envelope,
			passphrase
		})
	}),
	exportConfigMigration: (passphrase, includeSections) => apiJson("/api/bot/migration/export", {
		method: "POST",
		body: JSON.stringify({
			passphrase,
			...includeSections && includeSections.length > 0 ? { includeSections } : {}
		})
	}),
	previewConfigMigration: (envelopeOrPayload, passphrase) => apiJson("/api/bot/migration/preview", {
		method: "POST",
		body: JSON.stringify({
			envelope: envelopeOrPayload,
			...passphrase ? { passphrase } : {}
		})
	}),
	importConfigMigration: (params) => apiJson("/api/bot/migration/import", {
		method: "POST",
		body: JSON.stringify({
			envelope: params.envelopeOrPayload,
			...params.passphrase ? { passphrase: params.passphrase } : {},
			conflictStrategy: params.conflictStrategy,
			...params.selectedSections && params.selectedSections.length > 0 ? { selectedSections: params.selectedSections } : {}
		})
	}),
	exportSessionTransfer: (params) => apiJson("/api/bot/session/transfer/export", {
		method: "POST",
		body: JSON.stringify(params)
	}),
	importSessionTransfer: (params) => apiJson("/api/bot/session/transfer/import", {
		method: "POST",
		body: JSON.stringify(params)
	}),
	exportFullMigration: (params) => apiJson("/api/system/migration/full/export", {
		method: "POST",
		body: JSON.stringify(params)
	}),
	previewFullMigration: (params) => apiJson("/api/system/migration/full/preview", {
		method: "POST",
		body: JSON.stringify(params)
	}),
	importFullMigration: (params) => apiJson("/api/system/migration/full/import", {
		method: "POST",
		body: JSON.stringify(params)
	}),
	getAnalytics: (options) => apiJson("/api/bot/analytics", options),
	getSystemMonitor: (options) => apiJson("/api/bot/monitor", options),
	getRuntimeIntelligence: () => apiJson("/api/system/intelligence"),
	getRuntimeDiagnosticReport: () => apiJson("/api/system/intelligence/report"),
	recoverRuntimeIntelligence: (input) => apiJson("/api/system/intelligence/recover", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	overrideRuntimeCrashLoop: (note, botId) => apiJson("/api/system/intelligence/crash-loop/override", {
		method: "POST",
		body: JSON.stringify({
			note,
			botId
		})
	}),
	getSystemTelemetry: (filter) => {
		const params = new URLSearchParams();
		if (filter?.source && filter.source !== "ALL") params.set("source", filter.source);
		if (filter?.severity && filter.severity !== "ALL") params.set("severity", filter.severity);
		if (filter?.botId) params.set("botId", filter.botId);
		if (filter?.correlationId) params.set("correlationId", filter.correlationId);
		if (filter?.limit) params.set("limit", String(filter.limit));
		const q = params.toString();
		return apiJson(`/api/system/telemetry${q ? `?${q}` : ""}`);
	},
	getJobTraces: (filter) => {
		const params = new URLSearchParams();
		if (filter?.botId) params.set("botId", filter.botId);
		if (filter?.status && filter.status !== "ALL") params.set("status", filter.status);
		if (filter?.errorCategory && filter.errorCategory !== "ALL") params.set("errorCategory", filter.errorCategory);
		if (filter?.jobType) params.set("jobType", filter.jobType);
		if (filter?.failedOnly) params.set("failedOnly", "1");
		if (filter?.limit) params.set("limit", String(filter.limit));
		const q = params.toString();
		return apiJson(`/api/system/traces${q ? `?${q}` : ""}`);
	},
	getJobTraceDetail: (traceId) => apiJson(`/api/system/traces/${encodeURIComponent(traceId)}`),
	getIncidentOverview: (filter) => {
		const params = new URLSearchParams();
		if (filter?.botId) params.set("botId", filter.botId);
		if (filter?.limit) params.set("limit", String(filter.limit));
		const q = params.toString();
		return apiJson(`/api/system/incidents/overview${q ? `?${q}` : ""}`);
	},
	getWhatsAppPrivacyStatus: (requestInit) => apiJson("/api/bot/privacy", requestInit),
	updateWhatsAppPrivacySettings: (patch) => apiJson("/api/bot/privacy", {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	syncWhatsAppPrivacy: () => apiJson("/api/bot/privacy/sync", {
		method: "POST",
		body: JSON.stringify({})
	}),
	runAiAssist: (input) => apiJson("/api/bot/ai/assist", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	generateAiWorkflowDraft: (input) => apiJson("/api/bot/ai/workflow-draft", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	setActiveBotContext: (botId) => {
		const next = (botId || "default").trim() || "default";
		if (next !== currentActiveBotId) {
			const prevBotId = currentActiveBotId;
			currentActiveBotId = next;
			currentBotContextEpoch += 1;
			for (const [key, entry] of inFlightControlGets.entries()) if (entry.scopedToBot && entry.requestBotId === prevBotId) inFlightControlGets.delete(key);
		}
	},
	getActiveBotContext: () => currentActiveBotId,
	getMultiBotsSnapshot: () => apiJson("/api/bots"),
	setActiveBot: (botId) => apiJson("/api/bots/active", {
		method: "POST",
		body: JSON.stringify({ botId })
	}),
	updateGlobalBotConfig: (config, applyToExistingBots = false) => apiJson("/api/bots/global-config", {
		method: "PUT",
		body: JSON.stringify({
			config,
			applyToExistingBots
		})
	}),
	createBotInstance: (payload) => apiJson("/api/bots", {
		method: "POST",
		body: JSON.stringify(payload)
	}),
	updateBotInstance: (botId, patch) => apiJson(`/api/bots/${encodeURIComponent(botId)}`, {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	getBotConfigDiagnostics: () => apiJson("/api/bot/config/diagnostics"),
	getBotInstanceConfig: (botId) => apiJson(`/api/bots/${encodeURIComponent(botId)}/config`),
	getBotInstanceConfigDiagnostics: (botId) => apiJson(`/api/bots/${encodeURIComponent(botId)}/config/diagnostics`),
	updateBotInstanceConfig: (botId, patch) => apiJson(`/api/bots/${encodeURIComponent(botId)}/config`, {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	startBotInstance: (botId) => apiJson(`/api/bots/${encodeURIComponent(botId)}/start`, { method: "POST" }),
	stopBotInstance: (botId) => apiJson(`/api/bots/${encodeURIComponent(botId)}/stop`, { method: "POST" }),
	reconnectBotInstance: (botId) => apiJson(`/api/bots/${encodeURIComponent(botId)}/reconnect`, { method: "POST" }),
	requestBotQrPairing: (botId, isRefresh = false) => apiJson(`/api/bots/${encodeURIComponent(botId)}/qr/request`, {
		method: "POST",
		body: JSON.stringify({ isRefresh })
	}),
	requestBotPairingCode: (botId, phoneNumber) => apiJson(`/api/bots/${encodeURIComponent(botId)}/pairing-code`, {
		method: "POST",
		body: JSON.stringify({ phoneNumber })
	}),
	deleteBotSessionInstance: (botId) => apiJson(`/api/bots/${encodeURIComponent(botId)}/session`, { method: "DELETE" }),
	removeBotInstance: (botId) => apiJson(`/api/bots/${encodeURIComponent(botId)}`, { method: "DELETE" }),
	getPluginStoreSnapshot: () => apiJson("/api/bot/plugins/store"),
	installStorePlugin: (id) => apiJson(`/api/bot/plugins/store/${encodeURIComponent(id)}/install`, { method: "POST" }),
	toggleStorePlugin: (id, enabled) => apiJson(`/api/bot/plugins/store/${encodeURIComponent(id)}/toggle`, {
		method: "POST",
		body: JSON.stringify({ enabled })
	}),
	uninstallStorePlugin: (id) => apiJson(`/api/bot/plugins/store/${encodeURIComponent(id)}`, { method: "DELETE" }),
	getAiSettings: (requestInit) => apiJson("/api/bot/ai/settings", requestInit),
	updateAiSettings: (input) => apiJson("/api/bot/ai/settings", {
		method: "PUT",
		body: JSON.stringify(input)
	}),
	testAiConnection: (provider) => apiJson("/api/bot/ai/test", {
		method: "POST",
		body: JSON.stringify({ provider })
	}),
	deleteAiProviderKey: (provider) => apiJson(`/api/bot/ai/settings/${encodeURIComponent(provider)}`, { method: "DELETE" }),
	resetAiSettings: () => apiJson("/api/bot/ai/reset", { method: "POST" }),
	getStoreSnapshot: () => apiJson("/api/bot/store"),
	updateStoreProfile: (patch) => apiJson("/api/bot/store/profile", {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	uploadStoreLogo: (imageBase64) => apiJson("/api/bot/store/profile/logo", {
		method: "POST",
		body: JSON.stringify({ imageBase64 })
	}),
	upsertStoreProduct: (input) => apiJson("/api/bot/store/products", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteStoreProduct: (id) => apiJson(`/api/bot/store/products/${encodeURIComponent(id)}`, { method: "DELETE" }),
	createStoreOrder: (input) => apiJson("/api/bot/store/orders", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	updateStoreOrderStatus: (id, patch) => apiJson(`/api/bot/store/orders/${encodeURIComponent(id)}/status`, {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	deleteStoreOrder: (id) => apiJson(`/api/bot/store/orders/${encodeURIComponent(id)}`, { method: "DELETE" }),
	getPaymentSettings: (requestInit) => apiJson("/api/bot/payments", requestInit),
	updatePaymentGeneral: (input) => apiJson("/api/bot/payments/general", {
		method: "PUT",
		body: JSON.stringify(input)
	}),
	uploadStaticQris: (imageBase64, emvcoPayload) => apiJson("/api/bot/payments/static-qris", {
		method: "POST",
		body: JSON.stringify({
			imageBase64,
			emvcoPayload
		})
	}),
	removeStaticQris: () => apiJson("/api/bot/payments/static-qris", { method: "DELETE" }),
	updateDynamicQrisConfig: (input) => apiJson("/api/bot/payments/dynamic-qris", {
		method: "PUT",
		body: JSON.stringify(input)
	}),
	createDynamicQris: (input) => apiJson("/api/bot/payments/dynamic-qris/create", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	confirmPaymentTransaction: (txId, status) => apiJson(`/api/bot/payments/transactions/${encodeURIComponent(txId)}/confirm`, {
		method: "POST",
		body: JSON.stringify({ status })
	}),
	getUserGuideDoc: () => apiJson("/api/bot/docs/user-guide"),
	getDeviceContext: () => apiJson("/api/system/device-context"),
	updateDeviceContext: (input) => apiJson("/api/system/device-context", {
		method: "PUT",
		body: JSON.stringify(input)
	}),
	getHealth: () => apiJson("/api/health", void 0, true),
	getAuthStatus: () => apiJson("/api/auth/status", void 0, true),
	bootstrapAdmin: (payload) => apiJson("/api/auth/bootstrap-admin", {
		method: "POST",
		body: JSON.stringify(payload)
	}, true),
	registerAccount: (payload) => apiJson("/api/auth/register", {
		method: "POST",
		body: JSON.stringify(payload)
	}, true),
	loginAccount: (payload) => apiJson("/api/auth/login", {
		method: "POST",
		body: JSON.stringify(payload)
	}, true),
	loginWithPin: (pin) => apiJson("/api/auth/login-pin", {
		method: "POST",
		body: JSON.stringify({ pin })
	}, true),
	recoverOwnerPassword: (payload) => apiJson("/api/auth/recover-password", {
		method: "POST",
		body: JSON.stringify(payload)
	}, true),
	logoutAccount: () => apiJson("/api/auth/logout", { method: "POST" }, true),
	listUsers: () => apiJson("/api/auth/users"),
	createUser: (payload) => apiJson("/api/auth/users", {
		method: "POST",
		body: JSON.stringify(payload)
	}),
	updateUser: (userId, patch) => apiJson(`/api/auth/users/${encodeURIComponent(userId)}`, {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	updateAuthPolicy: (patch) => apiJson("/api/auth/policy", {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	getOwnerSecurityStatus: () => apiJson("/api/security/owner/status", void 0, true),
	setupLocalOwner: (payload) => apiJson("/api/security/owner/setup", {
		method: "POST",
		body: JSON.stringify(payload)
	}, true),
	unlockLocalOwner: (pin) => apiJson("/api/security/owner/unlock", {
		method: "POST",
		body: JSON.stringify({ pin })
	}, true),
	lockLocalOwner: () => apiJson("/api/security/owner/lock", { method: "POST" }, true),
	reauthLocalOwner: (pin) => apiJson("/api/security/owner/reauth", {
		method: "POST",
		body: JSON.stringify({ pin })
	}, true),
	changeLocalOwnerPin: (payload) => apiJson("/api/security/owner/change-pin", {
		method: "POST",
		body: JSON.stringify(payload)
	}),
	regenerateRecoveryCodes: (pin) => apiJson("/api/security/owner/recovery-codes/regenerate", {
		method: "POST",
		body: JSON.stringify({ pin })
	}),
	recoverLocalOwnerPin: (payload) => apiJson("/api/security/owner/recover", {
		method: "POST",
		body: JSON.stringify(payload)
	}, true),
	getLanDashboardStatus: () => apiJson("/api/dashboard/lan/status"),
	startLanDashboard: (port) => apiJson("/api/dashboard/lan/start", {
		method: "POST",
		body: JSON.stringify(port ? { port } : {})
	}),
	stopLanDashboard: () => apiJson("/api/dashboard/lan/stop", { method: "POST" }),
	issueLanDashboardToken: (payload) => apiJson("/api/dashboard/lan/tokens", {
		method: "POST",
		body: JSON.stringify(payload ?? {})
	}),
	revokeLanDashboardToken: (tokenId) => apiJson(`/api/dashboard/lan/tokens/${encodeURIComponent(tokenId)}`, { method: "DELETE" }),
	revokeAllLanDashboardTokens: () => apiJson("/api/dashboard/lan/tokens/revoke-all", { method: "POST" }),
	listLanPairings: () => apiJson("/api/dashboard/lan/pairings"),
	createLanPairing: (payload) => apiJson("/api/dashboard/lan/pairings", {
		method: "POST",
		body: JSON.stringify(payload ?? {})
	}),
	claimLanPairing: (payload) => apiJson("/api/dashboard/lan/pairings/claim", {
		method: "POST",
		body: JSON.stringify(payload)
	}, true),
	revokeLanPairing: (pairingId) => apiJson(`/api/dashboard/lan/pairings/${encodeURIComponent(pairingId)}`, { method: "DELETE" }),
	getLanAuditLogs: (limit = 80) => apiJson(`/api/dashboard/lan/audit?limit=${encodeURIComponent(limit)}`),
	getNewsletterStatus: (requestInit) => apiJson("/api/bot/newsletter", requestInit),
	runNewsletterAutoFollow: () => apiJson("/api/bot/newsletter/run", { method: "POST" }),
	addNewsletterChannel: (target) => apiJson("/api/bot/newsletter/channels", {
		method: "POST",
		body: JSON.stringify({ target })
	}),
	removeNewsletterChannel: (id) => apiJson(`/api/bot/newsletter/channels/${encodeURIComponent(id)}`, { method: "DELETE" }),
	getStudentSnapshot: () => apiJson("/api/student/snapshot"),
	exportStudentBundle: () => apiJson("/api/student/export", { method: "POST" }),
	importStudentBundle: (bundle, mode = "MERGE") => apiJson("/api/student/import", {
		method: "POST",
		body: JSON.stringify({
			bundle,
			mode
		})
	}),
	upsertStudentCourse: (input) => apiJson("/api/student/planner/course", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteStudentCourse: (id) => apiJson(`/api/student/planner/course/${encodeURIComponent(id)}`, { method: "DELETE" }),
	upsertStudentSchedule: (input) => apiJson("/api/student/planner/schedule", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteStudentSchedule: (id) => apiJson(`/api/student/planner/schedule/${encodeURIComponent(id)}`, { method: "DELETE" }),
	upsertStudentTask: (input) => apiJson("/api/student/planner/task", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteStudentTask: (id) => apiJson(`/api/student/planner/task/${encodeURIComponent(id)}`, { method: "DELETE" }),
	updateStudentGoals: (patch) => apiJson("/api/student/planner/goals", {
		method: "POST",
		body: JSON.stringify(patch)
	}),
	updateStudentFocusConfig: (patch) => apiJson("/api/student/focus/config", {
		method: "POST",
		body: JSON.stringify(patch)
	}),
	controlStudentFocus: (action, opts) => apiJson("/api/student/focus/control", {
		method: "POST",
		body: JSON.stringify({
			action,
			...opts
		})
	}),
	upsertFlashcardDeck: (input) => apiJson("/api/student/flashcards/deck", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteFlashcardDeck: (id) => apiJson(`/api/student/flashcards/deck/${encodeURIComponent(id)}`, { method: "DELETE" }),
	upsertFlashcard: (input) => apiJson("/api/student/flashcards/card", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteFlashcard: (id) => apiJson(`/api/student/flashcards/card/${encodeURIComponent(id)}`, { method: "DELETE" }),
	reviewFlashcard: (id, quality) => apiJson(`/api/student/flashcards/card/${encodeURIComponent(id)}/review`, {
		method: "POST",
		body: JSON.stringify({ quality })
	}),
	upsertStudentNote: (input) => apiJson("/api/student/notes", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteStudentNote: (id) => apiJson(`/api/student/notes/${encodeURIComponent(id)}`, { method: "DELETE" }),
	runStudentNoteAiAssist: (content, action) => apiJson("/api/student/notes/ai-assist", {
		method: "POST",
		body: JSON.stringify({
			content,
			action
		})
	}),
	upsertStudentAssignment: (input) => apiJson("/api/student/assignments", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteStudentAssignment: (id) => apiJson(`/api/student/assignments/${encodeURIComponent(id)}`, { method: "DELETE" }),
	evaluateStudentCalc: (expression, angleMode) => apiJson("/api/student/calc/evaluate", {
		method: "POST",
		body: JSON.stringify({
			expression,
			angleMode
		})
	}),
	clearStudentCalc: () => apiJson("/api/student/calc/clear", { method: "POST" }),
	updateStudentGpa: (input) => apiJson("/api/student/gpa", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	addStudentCitation: (input) => apiJson("/api/student/citations", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteStudentCitation: (id) => apiJson(`/api/student/citations/${encodeURIComponent(id)}`, { method: "DELETE" }),
	upsertStudentTemplate: (input) => apiJson("/api/student/templates", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteStudentTemplate: (id) => apiJson(`/api/student/templates/${encodeURIComponent(id)}`, { method: "DELETE" }),
	addStudentFinanceTx: (input) => apiJson("/api/student/finance/transaction", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteStudentFinanceTx: (id) => apiJson(`/api/student/finance/transaction/${encodeURIComponent(id)}`, { method: "DELETE" }),
	updateStudentFinanceBudget: (monthlyBudget, categoryBudgets) => apiJson("/api/student/finance/budget", {
		method: "POST",
		body: JSON.stringify({
			monthlyBudget,
			categoryBudgets
		})
	}),
	downloadStudentFinanceCsv: async () => {
		const res = await fetch(getApiUrl("/api/student/finance/export.csv"), {
			credentials: "include",
			headers: {
				...getAuthHeaders(),
				"x-bot-id": currentActiveBotId
			}
		});
		if (!res.ok) throw new Error("Gagal mengunduh CSV keuangan Student Workspace.");
		return res.text();
	},
	addStudentArchive: (input) => apiJson("/api/student/archive", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteStudentArchive: (id) => apiJson(`/api/student/archive/${encodeURIComponent(id)}`, { method: "DELETE" }),
	sendOrQueueWaMessage: (input) => apiJson("/api/student/wa/queue", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	cancelWaQueueItem: (id) => apiJson(`/api/student/wa/queue/${encodeURIComponent(id)}/cancel`, { method: "POST" }),
	flushWaQueue: () => apiJson("/api/student/wa/queue/flush", { method: "POST" }),
	createAnnouncementDraft: (input) => apiJson("/api/student/wa/announcement/draft", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	confirmAnnouncementDraft: (token) => apiJson(`/api/student/wa/announcement/${encodeURIComponent(token)}/confirm`, { method: "POST" }),
	cancelAnnouncementDraft: (token) => apiJson(`/api/student/wa/announcement/${encodeURIComponent(token)}/cancel`, { method: "POST" }),
	getPersonalReminders: (requestInit) => apiJson("/api/bot/personal-reminders", requestInit),
	updatePersonalReminderSettings: (patch) => apiJson("/api/bot/personal-reminders/settings", {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	upsertPersonalReminder: (input) => apiJson("/api/bot/personal-reminders/reminders", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	snoozePersonalReminder: (id, minutes) => apiJson(`/api/bot/personal-reminders/reminders/${encodeURIComponent(id)}/snooze`, {
		method: "POST",
		body: JSON.stringify({ minutes })
	}),
	completePersonalReminder: (id) => apiJson(`/api/bot/personal-reminders/reminders/${encodeURIComponent(id)}/complete`, { method: "POST" }),
	reactivatePersonalReminder: (id) => apiJson(`/api/bot/personal-reminders/reminders/${encodeURIComponent(id)}/reactivate`, { method: "POST" }),
	deletePersonalReminder: (id) => apiJson(`/api/bot/personal-reminders/reminders/${encodeURIComponent(id)}`, { method: "DELETE" }),
	clearPersonalReminderLogs: () => apiJson("/api/bot/personal-reminders/logs", { method: "DELETE" }),
	upsertPersonalTodo: (input) => apiJson("/api/bot/personal-reminders/todos", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	togglePersonalTodo: (id, completed) => apiJson(`/api/bot/personal-reminders/todos/${encodeURIComponent(id)}/toggle`, {
		method: "POST",
		body: JSON.stringify({ completed })
	}),
	deletePersonalTodo: (id) => apiJson(`/api/bot/personal-reminders/todos/${encodeURIComponent(id)}`, { method: "DELETE" }),
	clearCompletedPersonalTodos: () => apiJson("/api/bot/personal-reminders/todos/clear-completed", { method: "POST" }),
	getPersonalVault: (filter, requestInit) => {
		const params = new URLSearchParams();
		if (filter?.q) params.set("q", filter.q);
		if (filter?.itemType && filter.itemType !== "ALL") params.set("itemType", filter.itemType);
		if (filter?.category && filter.category !== "ALL") params.set("category", filter.category);
		if (filter?.tag) params.set("tag", filter.tag);
		if (filter?.sender) params.set("sender", filter.sender);
		if (filter?.favoriteOnly) params.set("favoriteOnly", "1");
		if (filter?.dateFromYmd) params.set("dateFromYmd", filter.dateFromYmd);
		if (filter?.dateToYmd) params.set("dateToYmd", filter.dateToYmd);
		const qs = params.toString();
		return apiJson(`/api/bot/vault${qs ? `?${qs}` : ""}`, requestInit);
	},
	saveManualVaultItem: (input) => apiJson("/api/bot/vault/items", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	updateVaultItem: (id, patch) => apiJson(`/api/bot/vault/items/${encodeURIComponent(id)}`, {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	deleteVaultItem: (id) => apiJson(`/api/bot/vault/items/${encodeURIComponent(id)}`, { method: "DELETE" }),
	clearPersonalVault: () => apiJson("/api/bot/vault/clear", { method: "POST" }),
	exportPersonalVaultJson: async () => {
		const res = await fetch(getApiUrl("/api/bot/vault/export"), {
			credentials: "include",
			headers: {
				...getAuthHeaders(),
				"x-bot-id": currentActiveBotId
			}
		});
		if (!res.ok) throw new Error("Gagal mengekspor data Personal Vault.");
		return res.text();
	},
	getVaultItemFileUrl: (id, download = false) => buildAuthenticatedMediaUrl(`/api/bot/vault/items/${encodeURIComponent(id)}/file`, {
		download,
		botId: currentActiveBotId
	}),
	getGroupAutomationSnapshot: () => apiJson("/api/bot/group-automation/snapshot"),
	updateGroupAutomationConfig: (input) => apiJson("/api/bot/group-automation/config", {
		method: "PUT",
		body: JSON.stringify(input)
	}),
	resetGroupAutomationOverride: (groupJid) => apiJson("/api/bot/group-automation/group-reset", {
		method: "POST",
		body: JSON.stringify({ groupJid })
	}),
	toggleGroupAutomationFeature: (input) => apiJson("/api/bot/group-automation/toggle", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	upsertGroupAutoReplyRule: (input) => apiJson("/api/bot/group-automation/auto-reply", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteGroupAutoReplyRule: (id) => apiJson(`/api/bot/group-automation/auto-reply/${encodeURIComponent(id)}`, { method: "DELETE" }),
	upsertGroupAutoReactRule: (input) => apiJson("/api/bot/group-automation/auto-react", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteGroupAutoReactRule: (id) => apiJson(`/api/bot/group-automation/auto-react/${encodeURIComponent(id)}`, { method: "DELETE" }),
	addGroupManualWarning: (input) => apiJson("/api/bot/group-automation/warnings", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	resetGroupAutomationWarnings: (groupJid, participantJid) => apiJson("/api/bot/group-automation/warnings/reset", {
		method: "POST",
		body: JSON.stringify({
			groupJid,
			participantJid
		})
	}),
	exportGroupAutomationConfigBackup: () => apiJson("/api/bot/group-automation/config-backup/export", {
		method: "POST",
		body: JSON.stringify({})
	}),
	importGroupAutomationConfigBackup: (bundle) => apiJson("/api/bot/group-automation/config-backup/import", {
		method: "POST",
		body: JSON.stringify(bundle)
	}),
	exportGroupLocalChatBackup: (input) => apiJson("/api/bot/group-automation/chat-backup/export", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	executeGroupDashboardAction: (input) => apiJson("/api/bot/group-automation/action", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	getGroupReliabilityReport: () => apiJson("/api/bot/group-automation/reliability"),
	dryRunGroupModeration: (input) => apiJson("/api/bot/group-automation/moderation/dry-run", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	clearGroupMemberRiskProfiles: (groupJid) => apiJson("/api/bot/group-automation/moderation/profiles/clear", {
		method: "POST",
		body: JSON.stringify({ groupJid })
	}),
	getGroupAuditLogs: (filter) => {
		const params = new URLSearchParams();
		if (filter?.source) params.set("source", filter.source);
		if (filter?.status) params.set("status", filter.status);
		if (filter?.groupJid) params.set("groupJid", filter.groupJid);
		if (filter?.limit) params.set("limit", String(filter.limit));
		const q = params.toString();
		return apiJson(`/api/bot/group-automation/audit${q ? `?${q}` : ""}`);
	},
	previewGroupConfigRollback: (versionId) => apiJson(`/api/bot/group-automation/versions/${encodeURIComponent(versionId)}/preview`),
	applyGroupConfigRollback: (versionId) => apiJson(`/api/bot/group-automation/versions/${encodeURIComponent(versionId)}/rollback`, {
		method: "POST",
		body: JSON.stringify({})
	}),
	getGroupWorkflowTemplates: () => apiJson("/api/bot/group-automation/workflows/templates"),
	upsertGroupVisualWorkflow: (input) => apiJson("/api/bot/group-automation/workflows", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	toggleGroupVisualWorkflow: (id, enabled) => apiJson(`/api/bot/group-automation/workflows/${encodeURIComponent(id)}/toggle`, {
		method: "POST",
		body: JSON.stringify({ enabled })
	}),
	duplicateGroupVisualWorkflow: (id) => apiJson(`/api/bot/group-automation/workflows/${encodeURIComponent(id)}/duplicate`, {
		method: "POST",
		body: JSON.stringify({})
	}),
	deleteGroupVisualWorkflow: (id) => apiJson(`/api/bot/group-automation/workflows/${encodeURIComponent(id)}`, { method: "DELETE" }),
	dryRunGroupVisualWorkflow: (input) => apiJson("/api/bot/group-automation/workflows/dry-run", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	getMultiAccountAutomationOverview: () => apiJson("/api/multi-account/automation/overview"),
	setMultiAccountDefaultBot: (botId) => apiJson("/api/multi-account/automation/default", {
		method: "POST",
		body: JSON.stringify({ botId })
	}),
	toggleMultiAccountBotEnabled: (botId, enabled) => apiJson("/api/multi-account/automation/toggle-enabled", {
		method: "POST",
		body: JSON.stringify({
			botId,
			enabled
		})
	}),
	updateMultiAccountGroupConfig: (botId, patch) => apiJson("/api/multi-account/automation/config", {
		method: "PUT",
		body: JSON.stringify({
			botId,
			patch
		})
	}),
	getBusinessSnapshot: (storeId) => apiJson(`/api/business/snapshot${storeId ? `?storeId=${encodeURIComponent(storeId)}` : ""}`),
	createBusinessStore: (input) => apiJson("/api/business/stores", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	updateBusinessStore: (storeId, patch) => apiJson(`/api/business/stores/${encodeURIComponent(storeId)}`, {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	activateBusinessStore: (storeId) => apiJson(`/api/business/stores/${encodeURIComponent(storeId)}/activate`, {
		method: "POST",
		body: JSON.stringify({})
	}),
	archiveBusinessStore: (storeId, archive = true) => apiJson(`/api/business/stores/${encodeURIComponent(storeId)}/archive`, {
		method: "POST",
		body: JSON.stringify({ archive })
	}),
	uploadBusinessStoreLogo: (storeId, imageBase64) => apiJson(`/api/business/stores/${encodeURIComponent(storeId)}/logo`, {
		method: "POST",
		body: JSON.stringify({ imageBase64 })
	}),
	upsertBusinessCategory: (input) => apiJson("/api/business/categories", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteBusinessCategory: (id, storeId) => apiJson(`/api/business/categories/${encodeURIComponent(id)}?storeId=${encodeURIComponent(storeId)}`, { method: "DELETE" }),
	upsertBusinessProduct: (input) => apiJson("/api/business/products", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteBusinessProduct: (id, storeId) => apiJson(`/api/business/products/${encodeURIComponent(id)}?storeId=${encodeURIComponent(storeId)}`, { method: "DELETE" }),
	importBusinessProductsCsv: (storeId, csvText) => apiJson("/api/business/products/import-csv", {
		method: "POST",
		body: JSON.stringify({
			storeId,
			csvText
		})
	}),
	recordBusinessStockMovement: (input) => apiJson("/api/business/inventory/movement", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	transferBusinessStock: (input) => apiJson("/api/business/inventory/transfer", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	upsertBusinessSupplier: (input) => apiJson("/api/business/suppliers", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	recordBusinessPurchase: (input) => apiJson("/api/business/purchases", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	upsertBusinessCustomer: (input) => apiJson("/api/business/customers", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	setCustomerOptIn: (storeId, phone, optIn) => apiJson("/api/business/customers/opt-in", {
		method: "POST",
		body: JSON.stringify({
			storeId,
			phone,
			optIn
		})
	}),
	calculateBusinessCart: (input) => apiJson("/api/business/cart/calculate", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	createBusinessOrder: (input) => apiJson("/api/business/orders", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	updateBusinessOrderStatus: (orderIdOrCode, patch) => apiJson(`/api/business/orders/${encodeURIComponent(orderIdOrCode)}/status`, {
		method: "PUT",
		body: JSON.stringify(patch)
	}),
	getBusinessOrderReceipt: (orderIdOrCode) => apiJson(`/api/business/orders/${encodeURIComponent(orderIdOrCode)}/receipt`),
	deleteBusinessOrder: (id, storeId) => apiJson(`/api/business/orders/${encodeURIComponent(id)}?storeId=${encodeURIComponent(storeId)}`, { method: "DELETE" }),
	recordBusinessTransaction: (input) => apiJson("/api/business/transactions", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	refundBusinessOrder: (input) => apiJson("/api/business/transactions/refund", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	openCashierShift: (input) => apiJson("/api/business/pos/shifts/open", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	closeCashierShift: (shiftId, input) => apiJson(`/api/business/pos/shifts/${encodeURIComponent(shiftId)}/close`, {
		method: "POST",
		body: JSON.stringify(input)
	}),
	syncOfflinePosBatch: (items) => apiJson("/api/business/pos/sync", {
		method: "POST",
		body: JSON.stringify({ items })
	}),
	recordBusinessExpense: (input) => apiJson("/api/business/expenses", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteBusinessExpense: (id, storeId) => apiJson(`/api/business/expenses/${encodeURIComponent(id)}?storeId=${encodeURIComponent(storeId)}`, { method: "DELETE" }),
	getFinancialReport: (params) => {
		const q = new URLSearchParams();
		if (params?.storeId) q.set("storeId", params.storeId);
		if (params?.period) q.set("period", params.period);
		if (params?.fromMs !== void 0) q.set("fromMs", String(params.fromMs));
		if (params?.toMs !== void 0) q.set("toMs", String(params.toMs));
		const qs = q.toString();
		return apiJson(`/api/business/reports/financial${qs ? `?${qs}` : ""}`);
	},
	upsertBusinessPromotion: (input) => apiJson("/api/business/promotions", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteBusinessPromotion: (id, storeId) => apiJson(`/api/business/promotions/${encodeURIComponent(id)}?storeId=${encodeURIComponent(storeId)}`, { method: "DELETE" }),
	createBusinessCampaign: (input) => apiJson("/api/business/campaigns", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	sendBusinessCampaign: (campaignId, confirm) => apiJson(`/api/business/campaigns/${encodeURIComponent(campaignId)}/send`, {
		method: "POST",
		body: JSON.stringify({ confirm })
	}),
	upsertBusinessReseller: (input) => apiJson("/api/business/resellers", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	updateWholesaleTiers: (tiers) => apiJson("/api/business/wholesale-tiers", {
		method: "PUT",
		body: JSON.stringify({ tiers })
	}),
	queryBusinessAiAssistant: (input) => apiJson("/api/business/ai/query", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	upsertBusinessStaff: (input) => apiJson("/api/business/staff", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteBusinessStaff: (id, storeId) => apiJson(`/api/business/staff/${encodeURIComponent(id)}?storeId=${encodeURIComponent(storeId)}`, { method: "DELETE" }),
	restoreBusinessBackup: (rawJson, mode = "REPLACE") => apiJson("/api/business/backup/restore", {
		method: "POST",
		body: JSON.stringify({
			rawJson,
			mode
		})
	}),
	getBusinessPrinters: (storeId) => apiJson(`/api/business/printers${storeId ? `?storeId=${encodeURIComponent(storeId)}` : ""}`),
	upsertBusinessPrinter: (input) => apiJson("/api/business/printers", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	deleteBusinessPrinter: (id, storeId) => apiJson(`/api/business/printers/${encodeURIComponent(id)}?storeId=${encodeURIComponent(storeId)}`, { method: "DELETE" }),
	testBusinessPrinterConnection: (id, storeId) => apiJson(`/api/business/printers/${encodeURIComponent(id)}/test-connection`, {
		method: "POST",
		body: JSON.stringify({ storeId })
	}),
	testPrintBusinessPrinter: (id, storeId) => apiJson(`/api/business/printers/${encodeURIComponent(id)}/test-print`, {
		method: "POST",
		body: JSON.stringify({ storeId })
	}),
	previewBusinessInvoice: (input) => apiJson("/api/business/printers/preview", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	printBusinessReceipt: (input) => apiJson("/api/business/printers/print", {
		method: "POST",
		body: JSON.stringify(input)
	}),
	retryBusinessPrintJob: (jobId, storeId) => apiJson(`/api/business/printers/jobs/${encodeURIComponent(jobId)}/retry`, {
		method: "POST",
		body: JSON.stringify({ storeId })
	}),
	ackBusinessPrintJob: (jobId, input) => apiJson(`/api/business/printers/jobs/${encodeURIComponent(jobId)}/ack`, {
		method: "POST",
		body: JSON.stringify(input)
	}),
	getRemoteHealth: () => apiJson("/api/remote/health", void 0, true),
	getRemoteControlStatus: () => apiJson("/api/remote/status"),
	updateRemoteRelayConfig: (payload) => apiJson("/api/remote/relay/config", {
		method: "POST",
		body: JSON.stringify(payload)
	}),
	reconnectRemoteTunnel: () => apiJson("/api/remote/relay/reconnect", { method: "POST" }),
	rotateRemoteHostCredentials: () => apiJson("/api/remote/auth/provision-rotate", { method: "POST" }),
	listRemotePairings: () => apiJson("/api/remote/pairings"),
	createRemotePairing: (payload) => apiJson("/api/remote/pairings", {
		method: "POST",
		body: JSON.stringify(payload ?? {})
	}),
	claimRemotePairing: (payload) => apiJson("/api/remote/pairings/claim", {
		method: "POST",
		body: JSON.stringify(payload)
	}, true),
	revokeRemotePairing: (pairingId) => apiJson(`/api/remote/pairings/${encodeURIComponent(pairingId)}`, { method: "DELETE" }),
	revokeRemoteDevice: (deviceId) => apiJson(`/api/remote/devices/${encodeURIComponent(deviceId)}`, { method: "DELETE" }),
	revokeAllRemoteDevices: () => apiJson("/api/remote/devices/revoke-all", { method: "POST" }),
	rotateRemoteToken: (deviceId) => apiJson("/api/remote/auth/rotate", {
		method: "POST",
		body: JSON.stringify(deviceId ? { deviceId } : {})
	}),
	getRemoteAudit: (limit = 80) => apiJson(`/api/remote/audit?limit=${encodeURIComponent(limit)}`),
	getSystemOpsSummary: (requestInit) => apiJson("/api/system/ops-summary", requestInit),
	recoverBotConnection: (botId) => apiJson("/api/bot/recover-connection", {
		method: "POST",
		body: JSON.stringify(botId ? { botId } : {})
	})
};
// src/core/i18n.ts
var UI_COPY = {
	id: {
		appTitle: "CUYARA Core",
		appSubtitle: "Platform Otomasi WhatsApp Android · @ITSME.CUYA",
		mockWarningBanner: "MODE MOCK ADAPTER PREVIEW — UI belum terhubung ke runtime Android/Baileys nyata. Status bukan koneksi WhatsApp sungguhan.",
		nav: {
			dashboard: "Dashboard",
			bots: "Multi-Bot WhatsApp",
			pairing: "Pairing & Sesi",
			features: "Fitur & Perintah",
			lists: "Blacklist & Whitelist",
			postStory: "Post Story",
			contacts: "Media & Kontak",
			studentWorkspace: "Student Workspace",
			pluginsEcosystem: "Plugin Manager & Store",
			businessStore: "Business Center",
			paymentSettings: "Pembayaran & QRIS",
			automationStudio: "Automation Studio",
			routingControl: "Prioritas, Tujuan & Alert",
			privateForwarder: "Private Chat Forwarder",
			schedulerBroadcast: "Message Scheduler",
			messageScheduler: "Message Scheduler",
			personalReminders: "Reminder & To-Do",
			personalVault: "Personal Vault",
			qrPdfTools: "QR, PDF, Grup & AI",
			systemControl: "Monitor, Keamanan & Webhook",
			logs: "Running Bot",
			architecture: "Dependencies & Docs",
			github: "GitHub & Update",
			aboutMe: "About Me"
		},
		controls: {
			start: "Start Bot",
			stop: "Stop Bot",
			reconnect: "Reconnect",
			deleteSession: "Delete Session",
			syncContacts: "Sinkronisasi Kontak",
			languageLabel: "Bahasa Bot & UI",
			checkUpdate: "Cek Update",
			checkingUpdate: "Mengecek…",
			updateAvailable: "Update",
			welcomePopup: "Welcome",
			backgroundGuard: "Izin Latar"
		},
		dashboard: {
			heroTitle: "Pusat Kendali Otomasi WhatsApp CUYARA Core",
			heroDesc: "Kelola bot WhatsApp multi-device, otomatisasi status dan pesan, integrasi AI Gemini, pengelolaan media, plugin, hingga pemantauan aktivitas langsung dari perangkat Android Anda.",
			runtimeStatusTitle: "Status Runtime & Koneksi",
			connectedNumberLabel: "Nomor Terhubung",
			notConnected: "Belum terhubung",
			sessionStatusLabel: "Status Sesi Auth",
			sessionPresent: "Tersimpan di direktori auth runtime",
			sessionMissing: "Belum ada sesi (perlu pairing)",
			quickStatsTitle: "Ringkasan Aktivitas Otomasi",
			recentLogsTitle: "Log Aktivitas & Event Terbaru",
			featureSummaryTitle: "Ringkasan Fitur Aktif"
		},
		pairing: {
			qrTitle: "Login dengan QR",
			codeTitle: "Login dengan Pairing Code",
			sessionTitle: "Informasi Sesi & Keamanan Auth",
			sessionNotice: "Credential auth Baileys hanya disimpan di storage filesystem runtime (server/Android) dan tidak pernah disimpan di browser localStorage.",
			stopKeepSessionNote: "Stop dan Disconnect tidak menghapus sesi secara otomatis. Gunakan tombol Delete Session secara sadar jika ingin pairing ulang.",
			deleteConfirmTitle: "Hapus Sesi WhatsApp?",
			deleteConfirmBody: "Tindakan ini akan menghentikan bot dan menghapus folder auth_info_baileys di runtime aktif. Anda harus melakukan QR Pairing atau Pairing Code ulang.",
			cancel: "Batal",
			confirmDelete: "Ya, Hapus Sesi"
		}
	},
	en: {
		appTitle: "CUYARA Core",
		appSubtitle: "Android WhatsApp Automation Platform · @ITSME.CUYA",
		mockWarningBanner: "MOCK ADAPTER PREVIEW MODE — UI is not connected to a live Node.js/Android Baileys runtime. Status shown is not a real WhatsApp connection.",
		nav: {
			dashboard: "Dashboard",
			bots: "Multi-Bot WhatsApp",
			pairing: "Pairing & Session",
			features: "Features & Commands",
			lists: "Blacklist & Whitelist",
			postStory: "Post Story",
			contacts: "Media & Contacts",
			studentWorkspace: "Student Workspace",
			pluginsEcosystem: "Plugin Manager & Store",
			businessStore: "Business Center",
			paymentSettings: "Payments & QRIS",
			automationStudio: "Automation Studio",
			routingControl: "Priority, Routing & Alerts",
			privateForwarder: "Private Chat Forwarder",
			schedulerBroadcast: "Message Scheduler",
			messageScheduler: "Message Scheduler",
			personalReminders: "Reminder & To-Do",
			personalVault: "Personal Vault",
			qrPdfTools: "QR, PDF, Group & AI",
			systemControl: "Monitor, Security & Webhooks",
			logs: "Running Bot",
			architecture: "Dependencies & Docs",
			github: "GitHub & Updates",
			aboutMe: "About Me"
		},
		controls: {
			start: "Start Bot",
			stop: "Stop Bot",
			reconnect: "Reconnect",
			deleteSession: "Delete Session",
			syncContacts: "Sync Contacts",
			languageLabel: "Bot & UI Language",
			checkUpdate: "Check Update",
			checkingUpdate: "Checking…",
			updateAvailable: "Update",
			welcomePopup: "Welcome",
			backgroundGuard: "Bg Guard"
		},
		dashboard: {
			heroTitle: "CUYARA Core WhatsApp Automation Hub",
			heroDesc: "Manage multi-device WhatsApp bots, status and message automation, Gemini AI integration, media tools, plugins, and live activity monitoring directly on your Android device.",
			runtimeStatusTitle: "Runtime & Connection Status",
			connectedNumberLabel: "Connected Number",
			notConnected: "Not connected",
			sessionStatusLabel: "Auth Session State",
			sessionPresent: "Stored in runtime auth directory",
			sessionMissing: "No session (pairing required)",
			quickStatsTitle: "Automation Activity Summary",
			recentLogsTitle: "Recent Activity & Runtime Events",
			featureSummaryTitle: "Active Features Summary"
		},
		pairing: {
			qrTitle: "Login with QR",
			codeTitle: "Login with Pairing Code",
			sessionTitle: "Session Info & Auth Security",
			sessionNotice: "Baileys auth credentials live strictly in runtime filesystem storage (server/Android) and are never saved in browser localStorage.",
			stopKeepSessionNote: "Stop and Disconnect never delete your session automatically. Use the explicit Delete Session button only when you want to re-pair.",
			deleteConfirmTitle: "Delete WhatsApp Session?",
			deleteConfirmBody: "This will stop the bot and remove the active auth_info_baileys directory. You will need to pair again via QR or Pairing Code.",
			cancel: "Cancel",
			confirmDelete: "Yes, Delete Session"
		}
	}
};
// src/core/authSessionViewModel.ts
function hasPersistedBotSession(info) {
	if (!info) return false;
	if (info.authSessionStatus === "AUTH_SESSION_INVALID" || info.connectionState === "LOGGED_OUT" || info.unifiedConnectionState === "SESSION_INVALID") return false;
	return Boolean(info.sessionExists || info.sessionPersisted || info.sessionRegistered || info.authSessionStatus === "AUTH_SESSION_VALID" || info.authSessionStatus === "AUTH_SESSION_PRESENT" || info.authSessionStatus === "AUTH_SESSION_RESTORING");
}
function resolveAuthSessionDisplay(options) {
	const { info, hydrated, language } = options;
	const copy = UI_COPY[language];
	const explicitStatus = info?.authSessionStatus;
	const hasSaved = hasPersistedBotSession(info);
	if (explicitStatus === "AUTH_SESSION_INVALID" || info?.connectionState === "LOGGED_OUT" || info?.unifiedConnectionState === "SESSION_INVALID") return {
		state: "INVALID",
		hasSavedSession: false,
		label: language === "id" ? "Sesi keluar / perlu pairing ulang" : "Session logged out (re-pair required)",
		toneClass: "font-medium text-[var(--lg-error-text)]"
	};
	if (explicitStatus === "AUTH_SESSION_RESTORING" || info?.unifiedConnectionState === "SESSION_RESTORING") return {
		state: "RESTORING",
		hasSavedSession: true,
		label: language === "id" ? "Tersimpan · Memulihkan sesi…" : "Saved · Restoring session…",
		toneClass: "font-medium text-[var(--lg-info-text)]"
	};
	if (hasSaved || explicitStatus === "AUTH_SESSION_VALID" || explicitStatus === "AUTH_SESSION_PRESENT") return {
		state: explicitStatus === "AUTH_SESSION_PRESENT" ? "PRESENT" : "VALID",
		hasSavedSession: true,
		label: explicitStatus === "AUTH_SESSION_PRESENT" ? language === "id" ? "Tersimpan (verifikasi sesi)" : "Saved (verifying session)" : copy.dashboard.sessionPresent,
		toneClass: "font-medium text-[var(--lg-success-text)]"
	};
	if (!hydrated && !info?.isMock) return {
		state: "CHECKING",
		hasSavedSession: false,
		label: language === "id" ? "Memeriksa status sesi…" : "Checking auth session…",
		toneClass: "font-medium text-[var(--md-on-surface-variant)]"
	};
	return {
		state: "MISSING",
		hasSavedSession: false,
		label: copy.dashboard.sessionMissing,
		toneClass: "text-[var(--lg-warning-text)]"
	};
}
function shouldDisplayBackendStatusBanner(params) {
	if (params.isMock) return false;
	const state = params.reliabilitySnap.lifecycleState;
	const hostState = String(params.localRuntimeStatus?.state ?? "").toUpperCase();
	if (state === "ERROR" || hostState === "ERROR") return true;
	if (state === "UNAVAILABLE" || !params.backendReachable) return true;
	if (state === "RESTARTING") return true;
	if (state === "STARTING") {
		const bootStarted = params.reliabilitySnap.bootStartedAtMs ?? 0;
		return (bootStarted > 0 ? (params.nowMs ?? Date.now()) - bootStarted : 0) > 2500;
	}
	return false;
}
function isIntentionalBotStop(info) {
	if (!info) return false;
	if (info.connectionState === "LOGGED_OUT" || info.unifiedConnectionState === "SESSION_INVALID" || info.authSessionStatus === "AUTH_SESSION_INVALID") return false;
	if (info.stoppedByUser === true) return true;
	if (info.desiredState === "STOPPED") return true;
	if (info.desiredState === void 0 && info.stoppedByUser === void 0 && (info.runtimeState === "STOPPED" || info.unifiedConnectionState === "STOPPED") && !info.lastError) return true;
	return false;
}
function shouldShowDisconnectAlertBanner(options) {
	const { info, notifyDisconnect, hasSavedSession } = options;
	if (!notifyDisconnect || !info || info.isMock || !hasSavedSession) return false;
	if (info.connectionState === "DISCONNECTED" && isIntentionalBotStop(info)) return false;
	return info.connectionState === "DISCONNECTED" || info.connectionState === "ERROR" || info.connectionState === "RECONNECTING" || info.connectionState === "NETWORK_OFFLINE";
}
function isStartBotButtonDisabled(info, busy = false) {
	return Boolean(busy || info?.connectionState === "CONNECTED");
}
// src/core/corePreferences.ts
/**
* Persistent UI preferences for CUYARA Core Control Center.
* Stored strictly in localStorage as non-sensitive presentation & safety flags.
* Never stores WhatsApp sessions, pairing keys, passphrases, or API tokens.
*/
var VALID_MATERIAL_YOU_SEEDS = /* @__PURE__ */ new Set([
	"lavender",
	"ocean",
	"sage",
	"peach",
	"monochrome"
]);
var CORE_PREFERENCES_STORAGE_KEY = "cuyara_core_ui_preferences_v1";
function clampGlassIntensity(value, fallback) {
	const num = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
	if (!Number.isFinite(num)) return fallback;
	return Math.min(150, Math.max(0, Math.round(num)));
}
var DEFAULT_CORE_PREFERENCES = {
	experienceMode: "BEGINNER",
	themeMode: "light",
	compactDensity: false,
	confirmRiskyActions: true,
	dashboardAutoRefresh: true,
	logAutoScroll: true,
	logRetentionLimit: 250,
	notifyDisconnect: true,
	notifyPluginError: true,
	technicalDrawerDefaultTab: "runtime",
	materialYouSeed: "lavender",
	glassBlurIntensity: 100,
	ambientLightingIntensity: 100
};
function sanitizeCorePreferences(raw) {
	if (!raw || typeof raw !== "object") return { ...DEFAULT_CORE_PREFERENCES };
	const obj = raw;
	const retention = obj.logRetentionLimit;
	const normalizedRetention = retention === 100 || retention === 250 || retention === 500 ? retention : DEFAULT_CORE_PREFERENCES.logRetentionLimit;
	const drawerTab = obj.technicalDrawerDefaultTab;
	const normalizedTab = drawerTab === "runtime" || drawerTab === "whatsapp" || drawerTab === "plugins" || drawerTab === "bridge" || drawerTab === "reliability" ? drawerTab : DEFAULT_CORE_PREFERENCES.technicalDrawerDefaultTab;
	const rawSeed = obj.materialYouSeed;
	const normalizedSeed = typeof rawSeed === "string" && VALID_MATERIAL_YOU_SEEDS.has(rawSeed) ? rawSeed : DEFAULT_CORE_PREFERENCES.materialYouSeed;
	return {
		experienceMode: obj.experienceMode === "ADVANCED" ? "ADVANCED" : "BEGINNER",
		themeMode: obj.themeMode === "dark" ? "dark" : "light",
		compactDensity: typeof obj.compactDensity === "boolean" ? obj.compactDensity : DEFAULT_CORE_PREFERENCES.compactDensity,
		confirmRiskyActions: typeof obj.confirmRiskyActions === "boolean" ? obj.confirmRiskyActions : DEFAULT_CORE_PREFERENCES.confirmRiskyActions,
		dashboardAutoRefresh: typeof obj.dashboardAutoRefresh === "boolean" ? obj.dashboardAutoRefresh : DEFAULT_CORE_PREFERENCES.dashboardAutoRefresh,
		logAutoScroll: typeof obj.logAutoScroll === "boolean" ? obj.logAutoScroll : DEFAULT_CORE_PREFERENCES.logAutoScroll,
		logRetentionLimit: normalizedRetention,
		notifyDisconnect: typeof obj.notifyDisconnect === "boolean" ? obj.notifyDisconnect : DEFAULT_CORE_PREFERENCES.notifyDisconnect,
		notifyPluginError: typeof obj.notifyPluginError === "boolean" ? obj.notifyPluginError : DEFAULT_CORE_PREFERENCES.notifyPluginError,
		technicalDrawerDefaultTab: normalizedTab,
		materialYouSeed: normalizedSeed,
		glassBlurIntensity: clampGlassIntensity(obj.glassBlurIntensity, DEFAULT_CORE_PREFERENCES.glassBlurIntensity),
		ambientLightingIntensity: clampGlassIntensity(obj.ambientLightingIntensity, DEFAULT_CORE_PREFERENCES.ambientLightingIntensity)
	};
}
function loadCorePreferences(storage) {
	try {
		const store = storage ?? (typeof window !== "undefined" ? window.localStorage : void 0);
		if (!store) return { ...DEFAULT_CORE_PREFERENCES };
		const raw = store.getItem(CORE_PREFERENCES_STORAGE_KEY);
		if (!raw) return { ...DEFAULT_CORE_PREFERENCES };
		return sanitizeCorePreferences(JSON.parse(raw));
	} catch {
		return { ...DEFAULT_CORE_PREFERENCES };
	}
}
function saveCorePreferences(prefs, storage) {
	const next = sanitizeCorePreferences({
		...loadCorePreferences(storage),
		...prefs
	});
	try {
		const store = storage ?? (typeof window !== "undefined" ? window.localStorage : void 0);
		if (store) store.setItem(CORE_PREFERENCES_STORAGE_KEY, JSON.stringify(next));
	} catch {}
	return next;
}
function resetCorePreferences(storage) {
	const next = { ...DEFAULT_CORE_PREFERENCES };
	try {
		const store = storage ?? (typeof window !== "undefined" ? window.localStorage : void 0);
		if (store) store.setItem(CORE_PREFERENCES_STORAGE_KEY, JSON.stringify(next));
	} catch {}
	return next;
}
function applyThemePreferencesToDocument(prefs, doc) {
	const target = doc ?? (typeof document !== "undefined" ? document : null);
	if (!target) return null;
	const safePrefs = sanitizeCorePreferences(prefs);
	const seedId = safePrefs.materialYouSeed;
	const isDark = safePrefs.themeMode === "dark";
	const seedMeta = MATERIAL_YOU_SEEDS.find((s) => s.id === seedId) ?? MATERIAL_YOU_SEEDS[0];
	const themeColor = isDark ? seedMeta.surfaceDim : seedMeta.surfaceDimLight;
	target.documentElement.classList.toggle("dark", isDark);
	target.documentElement.classList.toggle("light", !isDark);
	target.documentElement.style.colorScheme = isDark ? "dark" : "light";
	target.documentElement.dataset.m3Seed = seedId;
	target.documentElement.style.setProperty("--lg-blur-scale", (safePrefs.glassBlurIntensity / 100).toFixed(2));
	target.documentElement.style.setProperty("--md-ambient-scale", (safePrefs.ambientLightingIntensity / 100).toFixed(2));
	const themeMeta = target.querySelector("meta[name=\"theme-color\"]");
	if (themeMeta) themeMeta.setAttribute("content", themeColor);
	return {
		isDark,
		seedId,
		themeColor
	};
}
// node_modules/qrcode/lib/can-promise.js
var require_can_promise = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	module.exports = function() {
		return typeof Promise === "function" && Promise.prototype && Promise.prototype.then;
	};
}));
// node_modules/qrcode/lib/core/utils.js
var require_utils$1 = /* @__PURE__ */ __commonJSMin(((exports) => {
	var toSJISFunction;
	var CODEWORDS_COUNT = [
		0,
		26,
		44,
		70,
		100,
		134,
		172,
		196,
		242,
		292,
		346,
		404,
		466,
		532,
		581,
		655,
		733,
		815,
		901,
		991,
		1085,
		1156,
		1258,
		1364,
		1474,
		1588,
		1706,
		1828,
		1921,
		2051,
		2185,
		2323,
		2465,
		2611,
		2761,
		2876,
		3034,
		3196,
		3362,
		3532,
		3706
	];
	/**
	* Returns the QR Code size for the specified version
	*
	* @param  {Number} version QR Code version
	* @return {Number}         size of QR code
	*/
	exports.getSymbolSize = function getSymbolSize(version) {
		if (!version) throw new Error("\"version\" cannot be null or undefined");
		if (version < 1 || version > 40) throw new Error("\"version\" should be in range from 1 to 40");
		return version * 4 + 17;
	};
	/**
	* Returns the total number of codewords used to store data and EC information.
	*
	* @param  {Number} version QR Code version
	* @return {Number}         Data length in bits
	*/
	exports.getSymbolTotalCodewords = function getSymbolTotalCodewords(version) {
		return CODEWORDS_COUNT[version];
	};
	/**
	* Encode data with Bose-Chaudhuri-Hocquenghem
	*
	* @param  {Number} data Value to encode
	* @return {Number}      Encoded value
	*/
	exports.getBCHDigit = function(data) {
		let digit = 0;
		while (data !== 0) {
			digit++;
			data >>>= 1;
		}
		return digit;
	};
	exports.setToSJISFunction = function setToSJISFunction(f) {
		if (typeof f !== "function") throw new Error("\"toSJISFunc\" is not a valid function.");
		toSJISFunction = f;
	};
	exports.isKanjiModeEnabled = function() {
		return typeof toSJISFunction !== "undefined";
	};
	exports.toSJIS = function toSJIS(kanji) {
		return toSJISFunction(kanji);
	};
}));
// node_modules/qrcode/lib/core/error-correction-level.js
var require_error_correction_level = /* @__PURE__ */ __commonJSMin(((exports) => {
	exports.L = { bit: 1 };
	exports.M = { bit: 0 };
	exports.Q = { bit: 3 };
	exports.H = { bit: 2 };
	function fromString(string) {
		if (typeof string !== "string") throw new Error("Param is not a string");
		switch (string.toLowerCase()) {
			case "l":
			case "low": return exports.L;
			case "m":
			case "medium": return exports.M;
			case "q":
			case "quartile": return exports.Q;
			case "h":
			case "high": return exports.H;
			default: throw new Error("Unknown EC Level: " + string);
		}
	}
	exports.isValid = function isValid(level) {
		return level && typeof level.bit !== "undefined" && level.bit >= 0 && level.bit < 4;
	};
	exports.from = function from(value, defaultValue) {
		if (exports.isValid(value)) return value;
		try {
			return fromString(value);
		} catch (e) {
			return defaultValue;
		}
	};
}));
// node_modules/qrcode/lib/core/bit-buffer.js
var require_bit_buffer = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	function BitBuffer() {
		this.buffer = [];
		this.length = 0;
	}
	BitBuffer.prototype = {
		get: function(index) {
			const bufIndex = Math.floor(index / 8);
			return (this.buffer[bufIndex] >>> 7 - index % 8 & 1) === 1;
		},
		put: function(num, length) {
			for (let i = 0; i < length; i++) this.putBit((num >>> length - i - 1 & 1) === 1);
		},
		getLengthInBits: function() {
			return this.length;
		},
		putBit: function(bit) {
			const bufIndex = Math.floor(this.length / 8);
			if (this.buffer.length <= bufIndex) this.buffer.push(0);
			if (bit) this.buffer[bufIndex] |= 128 >>> this.length % 8;
			this.length++;
		}
	};
	module.exports = BitBuffer;
}));
// node_modules/qrcode/lib/core/bit-matrix.js
var require_bit_matrix = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/**
	* Helper class to handle QR Code symbol modules
	*
	* @param {Number} size Symbol size
	*/
	function BitMatrix(size) {
		if (!size || size < 1) throw new Error("BitMatrix size must be defined and greater than 0");
		this.size = size;
		this.data = new Uint8Array(size * size);
		this.reservedBit = new Uint8Array(size * size);
	}
	/**
	* Set bit value at specified location
	* If reserved flag is set, this bit will be ignored during masking process
	*
	* @param {Number}  row
	* @param {Number}  col
	* @param {Boolean} value
	* @param {Boolean} reserved
	*/
	BitMatrix.prototype.set = function(row, col, value, reserved) {
		const index = row * this.size + col;
		this.data[index] = value;
		if (reserved) this.reservedBit[index] = true;
	};
	/**
	* Returns bit value at specified location
	*
	* @param  {Number}  row
	* @param  {Number}  col
	* @return {Boolean}
	*/
	BitMatrix.prototype.get = function(row, col) {
		return this.data[row * this.size + col];
	};
	/**
	* Applies xor operator at specified location
	* (used during masking process)
	*
	* @param {Number}  row
	* @param {Number}  col
	* @param {Boolean} value
	*/
	BitMatrix.prototype.xor = function(row, col, value) {
		this.data[row * this.size + col] ^= value;
	};
	/**
	* Check if bit at specified location is reserved
	*
	* @param {Number}   row
	* @param {Number}   col
	* @return {Boolean}
	*/
	BitMatrix.prototype.isReserved = function(row, col) {
		return this.reservedBit[row * this.size + col];
	};
	module.exports = BitMatrix;
}));
// node_modules/qrcode/lib/core/alignment-pattern.js
var require_alignment_pattern = /* @__PURE__ */ __commonJSMin(((exports) => {
	/**
	* Alignment pattern are fixed reference pattern in defined positions
	* in a matrix symbology, which enables the decode software to re-synchronise
	* the coordinate mapping of the image modules in the event of moderate amounts
	* of distortion of the image.
	*
	* Alignment patterns are present only in QR Code symbols of version 2 or larger
	* and their number depends on the symbol version.
	*/
	var getSymbolSize = require_utils$1().getSymbolSize;
	/**
	* Calculate the row/column coordinates of the center module of each alignment pattern
	* for the specified QR Code version.
	*
	* The alignment patterns are positioned symmetrically on either side of the diagonal
	* running from the top left corner of the symbol to the bottom right corner.
	*
	* Since positions are simmetrical only half of the coordinates are returned.
	* Each item of the array will represent in turn the x and y coordinate.
	* @see {@link getPositions}
	*
	* @param  {Number} version QR Code version
	* @return {Array}          Array of coordinate
	*/
	exports.getRowColCoords = function getRowColCoords(version) {
		if (version === 1) return [];
		const posCount = Math.floor(version / 7) + 2;
		const size = getSymbolSize(version);
		const intervals = size === 145 ? 26 : Math.ceil((size - 13) / (2 * posCount - 2)) * 2;
		const positions = [size - 7];
		for (let i = 1; i < posCount - 1; i++) positions[i] = positions[i - 1] - intervals;
		positions.push(6);
		return positions.reverse();
	};
	/**
	* Returns an array containing the positions of each alignment pattern.
	* Each array's element represent the center point of the pattern as (x, y) coordinates
	*
	* Coordinates are calculated expanding the row/column coordinates returned by {@link getRowColCoords}
	* and filtering out the items that overlaps with finder pattern
	*
	* @example
	* For a Version 7 symbol {@link getRowColCoords} returns values 6, 22 and 38.
	* The alignment patterns, therefore, are to be centered on (row, column)
	* positions (6,22), (22,6), (22,22), (22,38), (38,22), (38,38).
	* Note that the coordinates (6,6), (6,38), (38,6) are occupied by finder patterns
	* and are not therefore used for alignment patterns.
	*
	* let pos = getPositions(7)
	* // [[6,22], [22,6], [22,22], [22,38], [38,22], [38,38]]
	*
	* @param  {Number} version QR Code version
	* @return {Array}          Array of coordinates
	*/
	exports.getPositions = function getPositions(version) {
		const coords = [];
		const pos = exports.getRowColCoords(version);
		const posLength = pos.length;
		for (let i = 0; i < posLength; i++) for (let j = 0; j < posLength; j++) {
			if (i === 0 && j === 0 || i === 0 && j === posLength - 1 || i === posLength - 1 && j === 0) continue;
			coords.push([pos[i], pos[j]]);
		}
		return coords;
	};
}));
// node_modules/qrcode/lib/core/finder-pattern.js
var require_finder_pattern = /* @__PURE__ */ __commonJSMin(((exports) => {
	var getSymbolSize = require_utils$1().getSymbolSize;
	var FINDER_PATTERN_SIZE = 7;
	/**
	* Returns an array containing the positions of each finder pattern.
	* Each array's element represent the top-left point of the pattern as (x, y) coordinates
	*
	* @param  {Number} version QR Code version
	* @return {Array}          Array of coordinates
	*/
	exports.getPositions = function getPositions(version) {
		const size = getSymbolSize(version);
		return [
			[0, 0],
			[size - FINDER_PATTERN_SIZE, 0],
			[0, size - FINDER_PATTERN_SIZE]
		];
	};
}));
// node_modules/qrcode/lib/core/mask-pattern.js
var require_mask_pattern = /* @__PURE__ */ __commonJSMin(((exports) => {
	/**
	* Data mask pattern reference
	* @type {Object}
	*/
	exports.Patterns = {
		PATTERN000: 0,
		PATTERN001: 1,
		PATTERN010: 2,
		PATTERN011: 3,
		PATTERN100: 4,
		PATTERN101: 5,
		PATTERN110: 6,
		PATTERN111: 7
	};
	/**
	* Weighted penalty scores for the undesirable features
	* @type {Object}
	*/
	var PenaltyScores = {
		N1: 3,
		N2: 3,
		N3: 40,
		N4: 10
	};
	/**
	* Check if mask pattern value is valid
	*
	* @param  {Number}  mask    Mask pattern
	* @return {Boolean}         true if valid, false otherwise
	*/
	exports.isValid = function isValid(mask) {
		return mask != null && mask !== "" && !isNaN(mask) && mask >= 0 && mask <= 7;
	};
	/**
	* Returns mask pattern from a value.
	* If value is not valid, returns undefined
	*
	* @param  {Number|String} value        Mask pattern value
	* @return {Number}                     Valid mask pattern or undefined
	*/
	exports.from = function from(value) {
		return exports.isValid(value) ? parseInt(value, 10) : void 0;
	};
	/**
	* Find adjacent modules in row/column with the same color
	* and assign a penalty value.
	*
	* Points: N1 + i
	* i is the amount by which the number of adjacent modules of the same color exceeds 5
	*/
	exports.getPenaltyN1 = function getPenaltyN1(data) {
		const size = data.size;
		let points = 0;
		let sameCountCol = 0;
		let sameCountRow = 0;
		let lastCol = null;
		let lastRow = null;
		for (let row = 0; row < size; row++) {
			sameCountCol = sameCountRow = 0;
			lastCol = lastRow = null;
			for (let col = 0; col < size; col++) {
				let module = data.get(row, col);
				if (module === lastCol) sameCountCol++;
				else {
					if (sameCountCol >= 5) points += PenaltyScores.N1 + (sameCountCol - 5);
					lastCol = module;
					sameCountCol = 1;
				}
				module = data.get(col, row);
				if (module === lastRow) sameCountRow++;
				else {
					if (sameCountRow >= 5) points += PenaltyScores.N1 + (sameCountRow - 5);
					lastRow = module;
					sameCountRow = 1;
				}
			}
			if (sameCountCol >= 5) points += PenaltyScores.N1 + (sameCountCol - 5);
			if (sameCountRow >= 5) points += PenaltyScores.N1 + (sameCountRow - 5);
		}
		return points;
	};
	/**
	* Find 2x2 blocks with the same color and assign a penalty value
	*
	* Points: N2 * (m - 1) * (n - 1)
	*/
	exports.getPenaltyN2 = function getPenaltyN2(data) {
		const size = data.size;
		let points = 0;
		for (let row = 0; row < size - 1; row++) for (let col = 0; col < size - 1; col++) {
			const last = data.get(row, col) + data.get(row, col + 1) + data.get(row + 1, col) + data.get(row + 1, col + 1);
			if (last === 4 || last === 0) points++;
		}
		return points * PenaltyScores.N2;
	};
	/**
	* Find 1:1:3:1:1 ratio (dark:light:dark:light:dark) pattern in row/column,
	* preceded or followed by light area 4 modules wide
	*
	* Points: N3 * number of pattern found
	*/
	exports.getPenaltyN3 = function getPenaltyN3(data) {
		const size = data.size;
		let points = 0;
		let bitsCol = 0;
		let bitsRow = 0;
		for (let row = 0; row < size; row++) {
			bitsCol = bitsRow = 0;
			for (let col = 0; col < size; col++) {
				bitsCol = bitsCol << 1 & 2047 | data.get(row, col);
				if (col >= 10 && (bitsCol === 1488 || bitsCol === 93)) points++;
				bitsRow = bitsRow << 1 & 2047 | data.get(col, row);
				if (col >= 10 && (bitsRow === 1488 || bitsRow === 93)) points++;
			}
		}
		return points * PenaltyScores.N3;
	};
	/**
	* Calculate proportion of dark modules in entire symbol
	*
	* Points: N4 * k
	*
	* k is the rating of the deviation of the proportion of dark modules
	* in the symbol from 50% in steps of 5%
	*/
	exports.getPenaltyN4 = function getPenaltyN4(data) {
		let darkCount = 0;
		const modulesCount = data.data.length;
		for (let i = 0; i < modulesCount; i++) darkCount += data.data[i];
		return Math.abs(Math.ceil(darkCount * 100 / modulesCount / 5) - 10) * PenaltyScores.N4;
	};
	/**
	* Return mask value at given position
	*
	* @param  {Number} maskPattern Pattern reference value
	* @param  {Number} i           Row
	* @param  {Number} j           Column
	* @return {Boolean}            Mask value
	*/
	function getMaskAt(maskPattern, i, j) {
		switch (maskPattern) {
			case exports.Patterns.PATTERN000: return (i + j) % 2 === 0;
			case exports.Patterns.PATTERN001: return i % 2 === 0;
			case exports.Patterns.PATTERN010: return j % 3 === 0;
			case exports.Patterns.PATTERN011: return (i + j) % 3 === 0;
			case exports.Patterns.PATTERN100: return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0;
			case exports.Patterns.PATTERN101: return i * j % 2 + i * j % 3 === 0;
			case exports.Patterns.PATTERN110: return (i * j % 2 + i * j % 3) % 2 === 0;
			case exports.Patterns.PATTERN111: return (i * j % 3 + (i + j) % 2) % 2 === 0;
			default: throw new Error("bad maskPattern:" + maskPattern);
		}
	}
	/**
	* Apply a mask pattern to a BitMatrix
	*
	* @param  {Number}    pattern Pattern reference number
	* @param  {BitMatrix} data    BitMatrix data
	*/
	exports.applyMask = function applyMask(pattern, data) {
		const size = data.size;
		for (let col = 0; col < size; col++) for (let row = 0; row < size; row++) {
			if (data.isReserved(row, col)) continue;
			data.xor(row, col, getMaskAt(pattern, row, col));
		}
	};
	/**
	* Returns the best mask pattern for data
	*
	* @param  {BitMatrix} data
	* @return {Number} Mask pattern reference number
	*/
	exports.getBestMask = function getBestMask(data, setupFormatFunc) {
		const numPatterns = Object.keys(exports.Patterns).length;
		let bestPattern = 0;
		let lowerPenalty = 1e400;
		for (let p = 0; p < numPatterns; p++) {
			setupFormatFunc(p);
			exports.applyMask(p, data);
			const penalty = exports.getPenaltyN1(data) + exports.getPenaltyN2(data) + exports.getPenaltyN3(data) + exports.getPenaltyN4(data);
			exports.applyMask(p, data);
			if (penalty < lowerPenalty) {
				lowerPenalty = penalty;
				bestPattern = p;
			}
		}
		return bestPattern;
	};
}));
// node_modules/qrcode/lib/core/error-correction-code.js
var require_error_correction_code = /* @__PURE__ */ __commonJSMin(((exports) => {
	var ECLevel = require_error_correction_level();
	var EC_BLOCKS_TABLE = [
		1,
		1,
		1,
		1,
		1,
		1,
		1,
		1,
		1,
		1,
		2,
		2,
		1,
		2,
		2,
		4,
		1,
		2,
		4,
		4,
		2,
		4,
		4,
		4,
		2,
		4,
		6,
		5,
		2,
		4,
		6,
		6,
		2,
		5,
		8,
		8,
		4,
		5,
		8,
		8,
		4,
		5,
		8,
		11,
		4,
		8,
		10,
		11,
		4,
		9,
		12,
		16,
		4,
		9,
		16,
		16,
		6,
		10,
		12,
		18,
		6,
		10,
		17,
		16,
		6,
		11,
		16,
		19,
		6,
		13,
		18,
		21,
		7,
		14,
		21,
		25,
		8,
		16,
		20,
		25,
		8,
		17,
		23,
		25,
		9,
		17,
		23,
		34,
		9,
		18,
		25,
		30,
		10,
		20,
		27,
		32,
		12,
		21,
		29,
		35,
		12,
		23,
		34,
		37,
		12,
		25,
		34,
		40,
		13,
		26,
		35,
		42,
		14,
		28,
		38,
		45,
		15,
		29,
		40,
		48,
		16,
		31,
		43,
		51,
		17,
		33,
		45,
		54,
		18,
		35,
		48,
		57,
		19,
		37,
		51,
		60,
		19,
		38,
		53,
		63,
		20,
		40,
		56,
		66,
		21,
		43,
		59,
		70,
		22,
		45,
		62,
		74,
		24,
		47,
		65,
		77,
		25,
		49,
		68,
		81
	];
	var EC_CODEWORDS_TABLE = [
		7,
		10,
		13,
		17,
		10,
		16,
		22,
		28,
		15,
		26,
		36,
		44,
		20,
		36,
		52,
		64,
		26,
		48,
		72,
		88,
		36,
		64,
		96,
		112,
		40,
		72,
		108,
		130,
		48,
		88,
		132,
		156,
		60,
		110,
		160,
		192,
		72,
		130,
		192,
		224,
		80,
		150,
		224,
		264,
		96,
		176,
		260,
		308,
		104,
		198,
		288,
		352,
		120,
		216,
		320,
		384,
		132,
		240,
		360,
		432,
		144,
		280,
		408,
		480,
		168,
		308,
		448,
		532,
		180,
		338,
		504,
		588,
		196,
		364,
		546,
		650,
		224,
		416,
		600,
		700,
		224,
		442,
		644,
		750,
		252,
		476,
		690,
		816,
		270,
		504,
		750,
		900,
		300,
		560,
		810,
		960,
		312,
		588,
		870,
		1050,
		336,
		644,
		952,
		1110,
		360,
		700,
		1020,
		1200,
		390,
		728,
		1050,
		1260,
		420,
		784,
		1140,
		1350,
		450,
		812,
		1200,
		1440,
		480,
		868,
		1290,
		1530,
		510,
		924,
		1350,
		1620,
		540,
		980,
		1440,
		1710,
		570,
		1036,
		1530,
		1800,
		570,
		1064,
		1590,
		1890,
		600,
		1120,
		1680,
		1980,
		630,
		1204,
		1770,
		2100,
		660,
		1260,
		1860,
		2220,
		720,
		1316,
		1950,
		2310,
		750,
		1372,
		2040,
		2430
	];
	/**
	* Returns the number of error correction block that the QR Code should contain
	* for the specified version and error correction level.
	*
	* @param  {Number} version              QR Code version
	* @param  {Number} errorCorrectionLevel Error correction level
	* @return {Number}                      Number of error correction blocks
	*/
	exports.getBlocksCount = function getBlocksCount(version, errorCorrectionLevel) {
		switch (errorCorrectionLevel) {
			case ECLevel.L: return EC_BLOCKS_TABLE[(version - 1) * 4 + 0];
			case ECLevel.M: return EC_BLOCKS_TABLE[(version - 1) * 4 + 1];
			case ECLevel.Q: return EC_BLOCKS_TABLE[(version - 1) * 4 + 2];
			case ECLevel.H: return EC_BLOCKS_TABLE[(version - 1) * 4 + 3];
			default: return;
		}
	};
	/**
	* Returns the number of error correction codewords to use for the specified
	* version and error correction level.
	*
	* @param  {Number} version              QR Code version
	* @param  {Number} errorCorrectionLevel Error correction level
	* @return {Number}                      Number of error correction codewords
	*/
	exports.getTotalCodewordsCount = function getTotalCodewordsCount(version, errorCorrectionLevel) {
		switch (errorCorrectionLevel) {
			case ECLevel.L: return EC_CODEWORDS_TABLE[(version - 1) * 4 + 0];
			case ECLevel.M: return EC_CODEWORDS_TABLE[(version - 1) * 4 + 1];
			case ECLevel.Q: return EC_CODEWORDS_TABLE[(version - 1) * 4 + 2];
			case ECLevel.H: return EC_CODEWORDS_TABLE[(version - 1) * 4 + 3];
			default: return;
		}
	};
}));
// node_modules/qrcode/lib/core/galois-field.js
var require_galois_field = /* @__PURE__ */ __commonJSMin(((exports) => {
	var EXP_TABLE = /* @__PURE__ */ new Uint8Array(512);
	var LOG_TABLE = /* @__PURE__ */ new Uint8Array(256);
	(function initTables() {
		let x = 1;
		for (let i = 0; i < 255; i++) {
			EXP_TABLE[i] = x;
			LOG_TABLE[x] = i;
			x <<= 1;
			if (x & 256) x ^= 285;
		}
		for (let i = 255; i < 512; i++) EXP_TABLE[i] = EXP_TABLE[i - 255];
	})();
	/**
	* Returns log value of n inside Galois Field
	*
	* @param  {Number} n
	* @return {Number}
	*/
	exports.log = function log(n) {
		if (n < 1) throw new Error("log(" + n + ")");
		return LOG_TABLE[n];
	};
	/**
	* Returns anti-log value of n inside Galois Field
	*
	* @param  {Number} n
	* @return {Number}
	*/
	exports.exp = function exp(n) {
		return EXP_TABLE[n];
	};
	/**
	* Multiplies two number inside Galois Field
	*
	* @param  {Number} x
	* @param  {Number} y
	* @return {Number}
	*/
	exports.mul = function mul(x, y) {
		if (x === 0 || y === 0) return 0;
		return EXP_TABLE[LOG_TABLE[x] + LOG_TABLE[y]];
	};
}));
// node_modules/qrcode/lib/core/polynomial.js
var require_polynomial = /* @__PURE__ */ __commonJSMin(((exports) => {
	var GF = require_galois_field();
	/**
	* Multiplies two polynomials inside Galois Field
	*
	* @param  {Uint8Array} p1 Polynomial
	* @param  {Uint8Array} p2 Polynomial
	* @return {Uint8Array}    Product of p1 and p2
	*/
	exports.mul = function mul(p1, p2) {
		const coeff = new Uint8Array(p1.length + p2.length - 1);
		for (let i = 0; i < p1.length; i++) for (let j = 0; j < p2.length; j++) coeff[i + j] ^= GF.mul(p1[i], p2[j]);
		return coeff;
	};
	/**
	* Calculate the remainder of polynomials division
	*
	* @param  {Uint8Array} divident Polynomial
	* @param  {Uint8Array} divisor  Polynomial
	* @return {Uint8Array}          Remainder
	*/
	exports.mod = function mod(divident, divisor) {
		let result = new Uint8Array(divident);
		while (result.length - divisor.length >= 0) {
			const coeff = result[0];
			for (let i = 0; i < divisor.length; i++) result[i] ^= GF.mul(divisor[i], coeff);
			let offset = 0;
			while (offset < result.length && result[offset] === 0) offset++;
			result = result.slice(offset);
		}
		return result;
	};
	/**
	* Generate an irreducible generator polynomial of specified degree
	* (used by Reed-Solomon encoder)
	*
	* @param  {Number} degree Degree of the generator polynomial
	* @return {Uint8Array}    Buffer containing polynomial coefficients
	*/
	exports.generateECPolynomial = function generateECPolynomial(degree) {
		let poly = new Uint8Array([1]);
		for (let i = 0; i < degree; i++) poly = exports.mul(poly, new Uint8Array([1, GF.exp(i)]));
		return poly;
	};
}));
// node_modules/qrcode/lib/core/reed-solomon-encoder.js
var require_reed_solomon_encoder = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var Polynomial = require_polynomial();
	function ReedSolomonEncoder(degree) {
		this.genPoly = void 0;
		this.degree = degree;
		if (this.degree) this.initialize(this.degree);
	}
	/**
	* Initialize the encoder.
	* The input param should correspond to the number of error correction codewords.
	*
	* @param  {Number} degree
	*/
	ReedSolomonEncoder.prototype.initialize = function initialize(degree) {
		this.degree = degree;
		this.genPoly = Polynomial.generateECPolynomial(this.degree);
	};
	/**
	* Encodes a chunk of data
	*
	* @param  {Uint8Array} data Buffer containing input data
	* @return {Uint8Array}      Buffer containing encoded data
	*/
	ReedSolomonEncoder.prototype.encode = function encode(data) {
		if (!this.genPoly) throw new Error("Encoder not initialized");
		const paddedData = new Uint8Array(data.length + this.degree);
		paddedData.set(data);
		const remainder = Polynomial.mod(paddedData, this.genPoly);
		const start = this.degree - remainder.length;
		if (start > 0) {
			const buff = new Uint8Array(this.degree);
			buff.set(remainder, start);
			return buff;
		}
		return remainder;
	};
	module.exports = ReedSolomonEncoder;
}));
// node_modules/qrcode/lib/core/version-check.js
var require_version_check = /* @__PURE__ */ __commonJSMin(((exports) => {
	/**
	* Check if QR Code version is valid
	*
	* @param  {Number}  version QR Code version
	* @return {Boolean}         true if valid version, false otherwise
	*/
	exports.isValid = function isValid(version) {
		return !isNaN(version) && version >= 1 && version <= 40;
	};
}));
// node_modules/qrcode/lib/core/regex.js
var require_regex = /* @__PURE__ */ __commonJSMin(((exports) => {
	var numeric = "[0-9]+";
	var alphanumeric = "[A-Z $%*+\\-./:]+";
	var kanji = "(?:[u3000-u303F]|[u3040-u309F]|[u30A0-u30FF]|[uFF00-uFFEF]|[u4E00-u9FAF]|[u2605-u2606]|[u2190-u2195]|u203B|[u2010u2015u2018u2019u2025u2026u201Cu201Du2225u2260]|[u0391-u0451]|[u00A7u00A8u00B1u00B4u00D7u00F7])+";
	kanji = kanji.replace(/u/g, "\\u");
	var byte = "(?:(?![A-Z0-9 $%*+\\-./:]|" + kanji + ")(?:.|[\r\n]))+";
	exports.KANJI = new RegExp(kanji, "g");
	exports.BYTE_KANJI = /* @__PURE__ */ new RegExp("[^A-Z0-9 $%*+\\-./:]+", "g");
	exports.BYTE = new RegExp(byte, "g");
	exports.NUMERIC = new RegExp(numeric, "g");
	exports.ALPHANUMERIC = new RegExp(alphanumeric, "g");
	var TEST_KANJI = new RegExp("^" + kanji + "$");
	var TEST_NUMERIC = /* @__PURE__ */ new RegExp("^[0-9]+$");
	var TEST_ALPHANUMERIC = /* @__PURE__ */ new RegExp("^[A-Z0-9 $%*+\\-./:]+$");
	exports.testKanji = function testKanji(str) {
		return TEST_KANJI.test(str);
	};
	exports.testNumeric = function testNumeric(str) {
		return TEST_NUMERIC.test(str);
	};
	exports.testAlphanumeric = function testAlphanumeric(str) {
		return TEST_ALPHANUMERIC.test(str);
	};
}));
// node_modules/qrcode/lib/core/mode.js
var require_mode = /* @__PURE__ */ __commonJSMin(((exports) => {
	var VersionCheck = require_version_check();
	var Regex = require_regex();
	/**
	* Numeric mode encodes data from the decimal digit set (0 - 9)
	* (byte values 30HEX to 39HEX).
	* Normally, 3 data characters are represented by 10 bits.
	*
	* @type {Object}
	*/
	exports.NUMERIC = {
		id: "Numeric",
		bit: 1,
		ccBits: [
			10,
			12,
			14
		]
	};
	/**
	* Alphanumeric mode encodes data from a set of 45 characters,
	* i.e. 10 numeric digits (0 - 9),
	*      26 alphabetic characters (A - Z),
	*   and 9 symbols (SP, $, %, *, +, -, ., /, :).
	* Normally, two input characters are represented by 11 bits.
	*
	* @type {Object}
	*/
	exports.ALPHANUMERIC = {
		id: "Alphanumeric",
		bit: 2,
		ccBits: [
			9,
			11,
			13
		]
	};
	/**
	* In byte mode, data is encoded at 8 bits per character.
	*
	* @type {Object}
	*/
	exports.BYTE = {
		id: "Byte",
		bit: 4,
		ccBits: [
			8,
			16,
			16
		]
	};
	/**
	* The Kanji mode efficiently encodes Kanji characters in accordance with
	* the Shift JIS system based on JIS X 0208.
	* The Shift JIS values are shifted from the JIS X 0208 values.
	* JIS X 0208 gives details of the shift coded representation.
	* Each two-byte character value is compacted to a 13-bit binary codeword.
	*
	* @type {Object}
	*/
	exports.KANJI = {
		id: "Kanji",
		bit: 8,
		ccBits: [
			8,
			10,
			12
		]
	};
	/**
	* Mixed mode will contain a sequences of data in a combination of any of
	* the modes described above
	*
	* @type {Object}
	*/
	exports.MIXED = { bit: -1 };
	/**
	* Returns the number of bits needed to store the data length
	* according to QR Code specifications.
	*
	* @param  {Mode}   mode    Data mode
	* @param  {Number} version QR Code version
	* @return {Number}         Number of bits
	*/
	exports.getCharCountIndicator = function getCharCountIndicator(mode, version) {
		if (!mode.ccBits) throw new Error("Invalid mode: " + mode);
		if (!VersionCheck.isValid(version)) throw new Error("Invalid version: " + version);
		if (version >= 1 && version < 10) return mode.ccBits[0];
		else if (version < 27) return mode.ccBits[1];
		return mode.ccBits[2];
	};
	/**
	* Returns the most efficient mode to store the specified data
	*
	* @param  {String} dataStr Input data string
	* @return {Mode}           Best mode
	*/
	exports.getBestModeForData = function getBestModeForData(dataStr) {
		if (Regex.testNumeric(dataStr)) return exports.NUMERIC;
		else if (Regex.testAlphanumeric(dataStr)) return exports.ALPHANUMERIC;
		else if (Regex.testKanji(dataStr)) return exports.KANJI;
		else return exports.BYTE;
	};
	/**
	* Return mode name as string
	*
	* @param {Mode} mode Mode object
	* @returns {String}  Mode name
	*/
	exports.toString = function toString(mode) {
		if (mode && mode.id) return mode.id;
		throw new Error("Invalid mode");
	};
	/**
	* Check if input param is a valid mode object
	*
	* @param   {Mode}    mode Mode object
	* @returns {Boolean} True if valid mode, false otherwise
	*/
	exports.isValid = function isValid(mode) {
		return mode && mode.bit && mode.ccBits;
	};
	/**
	* Get mode object from its name
	*
	* @param   {String} string Mode name
	* @returns {Mode}          Mode object
	*/
	function fromString(string) {
		if (typeof string !== "string") throw new Error("Param is not a string");
		switch (string.toLowerCase()) {
			case "numeric": return exports.NUMERIC;
			case "alphanumeric": return exports.ALPHANUMERIC;
			case "kanji": return exports.KANJI;
			case "byte": return exports.BYTE;
			default: throw new Error("Unknown mode: " + string);
		}
	}
	/**
	* Returns mode from a value.
	* If value is not a valid mode, returns defaultValue
	*
	* @param  {Mode|String} value        Encoding mode
	* @param  {Mode}        defaultValue Fallback value
	* @return {Mode}                     Encoding mode
	*/
	exports.from = function from(value, defaultValue) {
		if (exports.isValid(value)) return value;
		try {
			return fromString(value);
		} catch (e) {
			return defaultValue;
		}
	};
}));
// node_modules/qrcode/lib/core/version.js
var require_version = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Utils = require_utils$1();
	var ECCode = require_error_correction_code();
	var ECLevel = require_error_correction_level();
	var Mode = require_mode();
	var VersionCheck = require_version_check();
	var G18 = 7973;
	var G18_BCH = Utils.getBCHDigit(G18);
	function getBestVersionForDataLength(mode, length, errorCorrectionLevel) {
		for (let currentVersion = 1; currentVersion <= 40; currentVersion++) if (length <= exports.getCapacity(currentVersion, errorCorrectionLevel, mode)) return currentVersion;
	}
	function getReservedBitsCount(mode, version) {
		return Mode.getCharCountIndicator(mode, version) + 4;
	}
	function getTotalBitsFromDataArray(segments, version) {
		let totalBits = 0;
		segments.forEach(function(data) {
			const reservedBits = getReservedBitsCount(data.mode, version);
			totalBits += reservedBits + data.getBitsLength();
		});
		return totalBits;
	}
	function getBestVersionForMixedData(segments, errorCorrectionLevel) {
		for (let currentVersion = 1; currentVersion <= 40; currentVersion++) if (getTotalBitsFromDataArray(segments, currentVersion) <= exports.getCapacity(currentVersion, errorCorrectionLevel, Mode.MIXED)) return currentVersion;
	}
	/**
	* Returns version number from a value.
	* If value is not a valid version, returns defaultValue
	*
	* @param  {Number|String} value        QR Code version
	* @param  {Number}        defaultValue Fallback value
	* @return {Number}                     QR Code version number
	*/
	exports.from = function from(value, defaultValue) {
		if (VersionCheck.isValid(value)) return parseInt(value, 10);
		return defaultValue;
	};
	/**
	* Returns how much data can be stored with the specified QR code version
	* and error correction level
	*
	* @param  {Number} version              QR Code version (1-40)
	* @param  {Number} errorCorrectionLevel Error correction level
	* @param  {Mode}   mode                 Data mode
	* @return {Number}                      Quantity of storable data
	*/
	exports.getCapacity = function getCapacity(version, errorCorrectionLevel, mode) {
		if (!VersionCheck.isValid(version)) throw new Error("Invalid QR Code version");
		if (typeof mode === "undefined") mode = Mode.BYTE;
		const dataTotalCodewordsBits = (Utils.getSymbolTotalCodewords(version) - ECCode.getTotalCodewordsCount(version, errorCorrectionLevel)) * 8;
		if (mode === Mode.MIXED) return dataTotalCodewordsBits;
		const usableBits = dataTotalCodewordsBits - getReservedBitsCount(mode, version);
		switch (mode) {
			case Mode.NUMERIC: return Math.floor(usableBits / 10 * 3);
			case Mode.ALPHANUMERIC: return Math.floor(usableBits / 11 * 2);
			case Mode.KANJI: return Math.floor(usableBits / 13);
			case Mode.BYTE:
			default: return Math.floor(usableBits / 8);
		}
	};
	/**
	* Returns the minimum version needed to contain the amount of data
	*
	* @param  {Segment} data                    Segment of data
	* @param  {Number} [errorCorrectionLevel=H] Error correction level
	* @param  {Mode} mode                       Data mode
	* @return {Number}                          QR Code version
	*/
	exports.getBestVersionForData = function getBestVersionForData(data, errorCorrectionLevel) {
		let seg;
		const ecl = ECLevel.from(errorCorrectionLevel, ECLevel.M);
		if (Array.isArray(data)) {
			if (data.length > 1) return getBestVersionForMixedData(data, ecl);
			if (data.length === 0) return 1;
			seg = data[0];
		} else seg = data;
		return getBestVersionForDataLength(seg.mode, seg.getLength(), ecl);
	};
	/**
	* Returns version information with relative error correction bits
	*
	* The version information is included in QR Code symbols of version 7 or larger.
	* It consists of an 18-bit sequence containing 6 data bits,
	* with 12 error correction bits calculated using the (18, 6) Golay code.
	*
	* @param  {Number} version QR Code version
	* @return {Number}         Encoded version info bits
	*/
	exports.getEncodedBits = function getEncodedBits(version) {
		if (!VersionCheck.isValid(version) || version < 7) throw new Error("Invalid QR Code version");
		let d = version << 12;
		while (Utils.getBCHDigit(d) - G18_BCH >= 0) d ^= G18 << Utils.getBCHDigit(d) - G18_BCH;
		return version << 12 | d;
	};
}));
// node_modules/qrcode/lib/core/format-info.js
var require_format_info = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Utils = require_utils$1();
	var G15 = 1335;
	var G15_MASK = 21522;
	var G15_BCH = Utils.getBCHDigit(G15);
	/**
	* Returns format information with relative error correction bits
	*
	* The format information is a 15-bit sequence containing 5 data bits,
	* with 10 error correction bits calculated using the (15, 5) BCH code.
	*
	* @param  {Number} errorCorrectionLevel Error correction level
	* @param  {Number} mask                 Mask pattern
	* @return {Number}                      Encoded format information bits
	*/
	exports.getEncodedBits = function getEncodedBits(errorCorrectionLevel, mask) {
		const data = errorCorrectionLevel.bit << 3 | mask;
		let d = data << 10;
		while (Utils.getBCHDigit(d) - G15_BCH >= 0) d ^= G15 << Utils.getBCHDigit(d) - G15_BCH;
		return (data << 10 | d) ^ G15_MASK;
	};
}));
// node_modules/qrcode/lib/core/numeric-data.js
var require_numeric_data = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var Mode = require_mode();
	function NumericData(data) {
		this.mode = Mode.NUMERIC;
		this.data = data.toString();
	}
	NumericData.getBitsLength = function getBitsLength(length) {
		return 10 * Math.floor(length / 3) + (length % 3 ? length % 3 * 3 + 1 : 0);
	};
	NumericData.prototype.getLength = function getLength() {
		return this.data.length;
	};
	NumericData.prototype.getBitsLength = function getBitsLength() {
		return NumericData.getBitsLength(this.data.length);
	};
	NumericData.prototype.write = function write(bitBuffer) {
		let i, group, value;
		for (i = 0; i + 3 <= this.data.length; i += 3) {
			group = this.data.substr(i, 3);
			value = parseInt(group, 10);
			bitBuffer.put(value, 10);
		}
		const remainingNum = this.data.length - i;
		if (remainingNum > 0) {
			group = this.data.substr(i);
			value = parseInt(group, 10);
			bitBuffer.put(value, remainingNum * 3 + 1);
		}
	};
	module.exports = NumericData;
}));
// node_modules/qrcode/lib/core/alphanumeric-data.js
var require_alphanumeric_data = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var Mode = require_mode();
	/**
	* Array of characters available in alphanumeric mode
	*
	* As per QR Code specification, to each character
	* is assigned a value from 0 to 44 which in this case coincides
	* with the array index
	*
	* @type {Array}
	*/
	var ALPHA_NUM_CHARS = [
		"0",
		"1",
		"2",
		"3",
		"4",
		"5",
		"6",
		"7",
		"8",
		"9",
		"A",
		"B",
		"C",
		"D",
		"E",
		"F",
		"G",
		"H",
		"I",
		"J",
		"K",
		"L",
		"M",
		"N",
		"O",
		"P",
		"Q",
		"R",
		"S",
		"T",
		"U",
		"V",
		"W",
		"X",
		"Y",
		"Z",
		" ",
		"$",
		"%",
		"*",
		"+",
		"-",
		".",
		"/",
		":"
	];
	function AlphanumericData(data) {
		this.mode = Mode.ALPHANUMERIC;
		this.data = data;
	}
	AlphanumericData.getBitsLength = function getBitsLength(length) {
		return 11 * Math.floor(length / 2) + 6 * (length % 2);
	};
	AlphanumericData.prototype.getLength = function getLength() {
		return this.data.length;
	};
	AlphanumericData.prototype.getBitsLength = function getBitsLength() {
		return AlphanumericData.getBitsLength(this.data.length);
	};
	AlphanumericData.prototype.write = function write(bitBuffer) {
		let i = 0;
		for (; i + 2 <= this.data.length; i += 2) {
			let value = ALPHA_NUM_CHARS.indexOf(this.data[i]) * 45;
			value += ALPHA_NUM_CHARS.indexOf(this.data[i + 1]);
			bitBuffer.put(value, 11);
		}
		if (this.data.length % 2) bitBuffer.put(ALPHA_NUM_CHARS.indexOf(this.data[i]), 6);
	};
	module.exports = AlphanumericData;
}));
// node_modules/qrcode/lib/core/byte-data.js
var require_byte_data = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var Mode = require_mode();
	function ByteData(data) {
		this.mode = Mode.BYTE;
		if (typeof data === "string") this.data = new TextEncoder().encode(data);
		else this.data = new Uint8Array(data);
	}
	ByteData.getBitsLength = function getBitsLength(length) {
		return length * 8;
	};
	ByteData.prototype.getLength = function getLength() {
		return this.data.length;
	};
	ByteData.prototype.getBitsLength = function getBitsLength() {
		return ByteData.getBitsLength(this.data.length);
	};
	ByteData.prototype.write = function(bitBuffer) {
		for (let i = 0, l = this.data.length; i < l; i++) bitBuffer.put(this.data[i], 8);
	};
	module.exports = ByteData;
}));
// node_modules/qrcode/lib/core/kanji-data.js
var require_kanji_data = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var Mode = require_mode();
	var Utils = require_utils$1();
	function KanjiData(data) {
		this.mode = Mode.KANJI;
		this.data = data;
	}
	KanjiData.getBitsLength = function getBitsLength(length) {
		return length * 13;
	};
	KanjiData.prototype.getLength = function getLength() {
		return this.data.length;
	};
	KanjiData.prototype.getBitsLength = function getBitsLength() {
		return KanjiData.getBitsLength(this.data.length);
	};
	KanjiData.prototype.write = function(bitBuffer) {
		let i = 0;
		for (; i < this.data.length; i++) {
			let value = Utils.toSJIS(this.data[i]);
			if (value >= 33088 && value <= 40956) value -= 33088;
			else if (value >= 57408 && value <= 60351) value -= 49472;
			else throw new Error("Invalid SJIS character: " + this.data[i] + "\nMake sure your charset is UTF-8");
			value = (value >>> 8 & 255) * 192 + (value & 255);
			bitBuffer.put(value, 13);
		}
	};
	module.exports = KanjiData;
}));
// node_modules/dijkstrajs/dijkstra.js
var require_dijkstra = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/******************************************************************************
	* Created 2008-08-19.
	*
	* Dijkstra path-finding functions. Adapted from the Dijkstar Python project.
	*
	* Copyright (C) 2008
	*   Wyatt Baldwin <self@wyattbaldwin.com>
	*   All rights reserved
	*
	* Licensed under the MIT license.
	*
	*   http://www.opensource.org/licenses/mit-license.php
	*
	* THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
	* IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
	* FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
	* AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
	* LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
	* OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
	* THE SOFTWARE.
	*****************************************************************************/
	var dijkstra = {
		single_source_shortest_paths: function(graph, s, d) {
			var predecessors = {};
			var costs = {};
			costs[s] = 0;
			var open = dijkstra.PriorityQueue.make();
			open.push(s, 0);
			var closest, u, v, cost_of_s_to_u, adjacent_nodes, cost_of_e, cost_of_s_to_u_plus_cost_of_e, cost_of_s_to_v, first_visit;
			while (!open.empty()) {
				closest = open.pop();
				u = closest.value;
				cost_of_s_to_u = closest.cost;
				adjacent_nodes = graph[u] || {};
				for (v in adjacent_nodes) if (adjacent_nodes.hasOwnProperty(v)) {
					cost_of_e = adjacent_nodes[v];
					cost_of_s_to_u_plus_cost_of_e = cost_of_s_to_u + cost_of_e;
					cost_of_s_to_v = costs[v];
					first_visit = typeof costs[v] === "undefined";
					if (first_visit || cost_of_s_to_v > cost_of_s_to_u_plus_cost_of_e) {
						costs[v] = cost_of_s_to_u_plus_cost_of_e;
						open.push(v, cost_of_s_to_u_plus_cost_of_e);
						predecessors[v] = u;
					}
				}
			}
			if (typeof d !== "undefined" && typeof costs[d] === "undefined") {
				var msg = [
					"Could not find a path from ",
					s,
					" to ",
					d,
					"."
				].join("");
				throw new Error(msg);
			}
			return predecessors;
		},
		extract_shortest_path_from_predecessor_list: function(predecessors, d) {
			var nodes = [];
			var u = d;
			while (u) {
				nodes.push(u);
				predecessors[u];
				u = predecessors[u];
			}
			nodes.reverse();
			return nodes;
		},
		find_path: function(graph, s, d) {
			var predecessors = dijkstra.single_source_shortest_paths(graph, s, d);
			return dijkstra.extract_shortest_path_from_predecessor_list(predecessors, d);
		},
		/**
		* A very naive priority queue implementation.
		*/
		PriorityQueue: {
			make: function(opts) {
				var T = dijkstra.PriorityQueue, t = {}, key;
				opts = opts || {};
				for (key in T) if (T.hasOwnProperty(key)) t[key] = T[key];
				t.queue = [];
				t.sorter = opts.sorter || T.default_sorter;
				return t;
			},
			default_sorter: function(a, b) {
				return a.cost - b.cost;
			},
			/**
			* Add a new item to the queue and ensure the highest priority element
			* is at the front of the queue.
			*/
			push: function(value, cost) {
				var item = {
					value,
					cost
				};
				this.queue.push(item);
				this.queue.sort(this.sorter);
			},
			/**
			* Return the highest priority element in the queue.
			*/
			pop: function() {
				return this.queue.shift();
			},
			empty: function() {
				return this.queue.length === 0;
			}
		}
	};
	if (typeof module !== "undefined") module.exports = dijkstra;
}));
// node_modules/qrcode/lib/core/segments.js
var require_segments = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Mode = require_mode();
	var NumericData = require_numeric_data();
	var AlphanumericData = require_alphanumeric_data();
	var ByteData = require_byte_data();
	var KanjiData = require_kanji_data();
	var Regex = require_regex();
	var Utils = require_utils$1();
	var dijkstra = require_dijkstra();
	/**
	* Returns UTF8 byte length
	*
	* @param  {String} str Input string
	* @return {Number}     Number of byte
	*/
	function getStringByteLength(str) {
		return unescape(encodeURIComponent(str)).length;
	}
	/**
	* Get a list of segments of the specified mode
	* from a string
	*
	* @param  {Mode}   mode Segment mode
	* @param  {String} str  String to process
	* @return {Array}       Array of object with segments data
	*/
	function getSegments(regex, mode, str) {
		const segments = [];
		let result;
		while ((result = regex.exec(str)) !== null) segments.push({
			data: result[0],
			index: result.index,
			mode,
			length: result[0].length
		});
		return segments;
	}
	/**
	* Extracts a series of segments with the appropriate
	* modes from a string
	*
	* @param  {String} dataStr Input string
	* @return {Array}          Array of object with segments data
	*/
	function getSegmentsFromString(dataStr) {
		const numSegs = getSegments(Regex.NUMERIC, Mode.NUMERIC, dataStr);
		const alphaNumSegs = getSegments(Regex.ALPHANUMERIC, Mode.ALPHANUMERIC, dataStr);
		let byteSegs;
		let kanjiSegs;
		if (Utils.isKanjiModeEnabled()) {
			byteSegs = getSegments(Regex.BYTE, Mode.BYTE, dataStr);
			kanjiSegs = getSegments(Regex.KANJI, Mode.KANJI, dataStr);
		} else {
			byteSegs = getSegments(Regex.BYTE_KANJI, Mode.BYTE, dataStr);
			kanjiSegs = [];
		}
		return numSegs.concat(alphaNumSegs, byteSegs, kanjiSegs).sort(function(s1, s2) {
			return s1.index - s2.index;
		}).map(function(obj) {
			return {
				data: obj.data,
				mode: obj.mode,
				length: obj.length
			};
		});
	}
	/**
	* Returns how many bits are needed to encode a string of
	* specified length with the specified mode
	*
	* @param  {Number} length String length
	* @param  {Mode} mode     Segment mode
	* @return {Number}        Bit length
	*/
	function getSegmentBitsLength(length, mode) {
		switch (mode) {
			case Mode.NUMERIC: return NumericData.getBitsLength(length);
			case Mode.ALPHANUMERIC: return AlphanumericData.getBitsLength(length);
			case Mode.KANJI: return KanjiData.getBitsLength(length);
			case Mode.BYTE: return ByteData.getBitsLength(length);
		}
	}
	/**
	* Merges adjacent segments which have the same mode
	*
	* @param  {Array} segs Array of object with segments data
	* @return {Array}      Array of object with segments data
	*/
	function mergeSegments(segs) {
		return segs.reduce(function(acc, curr) {
			const prevSeg = acc.length - 1 >= 0 ? acc[acc.length - 1] : null;
			if (prevSeg && prevSeg.mode === curr.mode) {
				acc[acc.length - 1].data += curr.data;
				return acc;
			}
			acc.push(curr);
			return acc;
		}, []);
	}
	/**
	* Generates a list of all possible nodes combination which
	* will be used to build a segments graph.
	*
	* Nodes are divided by groups. Each group will contain a list of all the modes
	* in which is possible to encode the given text.
	*
	* For example the text '12345' can be encoded as Numeric, Alphanumeric or Byte.
	* The group for '12345' will contain then 3 objects, one for each
	* possible encoding mode.
	*
	* Each node represents a possible segment.
	*
	* @param  {Array} segs Array of object with segments data
	* @return {Array}      Array of object with segments data
	*/
	function buildNodes(segs) {
		const nodes = [];
		for (let i = 0; i < segs.length; i++) {
			const seg = segs[i];
			switch (seg.mode) {
				case Mode.NUMERIC:
					nodes.push([
						seg,
						{
							data: seg.data,
							mode: Mode.ALPHANUMERIC,
							length: seg.length
						},
						{
							data: seg.data,
							mode: Mode.BYTE,
							length: seg.length
						}
					]);
					break;
				case Mode.ALPHANUMERIC:
					nodes.push([seg, {
						data: seg.data,
						mode: Mode.BYTE,
						length: seg.length
					}]);
					break;
				case Mode.KANJI:
					nodes.push([seg, {
						data: seg.data,
						mode: Mode.BYTE,
						length: getStringByteLength(seg.data)
					}]);
					break;
				case Mode.BYTE: nodes.push([{
					data: seg.data,
					mode: Mode.BYTE,
					length: getStringByteLength(seg.data)
				}]);
			}
		}
		return nodes;
	}
	/**
	* Builds a graph from a list of nodes.
	* All segments in each node group will be connected with all the segments of
	* the next group and so on.
	*
	* At each connection will be assigned a weight depending on the
	* segment's byte length.
	*
	* @param  {Array} nodes    Array of object with segments data
	* @param  {Number} version QR Code version
	* @return {Object}         Graph of all possible segments
	*/
	function buildGraph(nodes, version) {
		const table = {};
		const graph = { start: {} };
		let prevNodeIds = ["start"];
		for (let i = 0; i < nodes.length; i++) {
			const nodeGroup = nodes[i];
			const currentNodeIds = [];
			for (let j = 0; j < nodeGroup.length; j++) {
				const node = nodeGroup[j];
				const key = "" + i + j;
				currentNodeIds.push(key);
				table[key] = {
					node,
					lastCount: 0
				};
				graph[key] = {};
				for (let n = 0; n < prevNodeIds.length; n++) {
					const prevNodeId = prevNodeIds[n];
					if (table[prevNodeId] && table[prevNodeId].node.mode === node.mode) {
						graph[prevNodeId][key] = getSegmentBitsLength(table[prevNodeId].lastCount + node.length, node.mode) - getSegmentBitsLength(table[prevNodeId].lastCount, node.mode);
						table[prevNodeId].lastCount += node.length;
					} else {
						if (table[prevNodeId]) table[prevNodeId].lastCount = node.length;
						graph[prevNodeId][key] = getSegmentBitsLength(node.length, node.mode) + 4 + Mode.getCharCountIndicator(node.mode, version);
					}
				}
			}
			prevNodeIds = currentNodeIds;
		}
		for (let n = 0; n < prevNodeIds.length; n++) graph[prevNodeIds[n]].end = 0;
		return {
			map: graph,
			table
		};
	}
	/**
	* Builds a segment from a specified data and mode.
	* If a mode is not specified, the more suitable will be used.
	*
	* @param  {String} data             Input data
	* @param  {Mode | String} modesHint Data mode
	* @return {Segment}                 Segment
	*/
	function buildSingleSegment(data, modesHint) {
		let mode;
		const bestMode = Mode.getBestModeForData(data);
		mode = Mode.from(modesHint, bestMode);
		if (mode !== Mode.BYTE && mode.bit < bestMode.bit) throw new Error("\"" + data + "\" cannot be encoded with mode " + Mode.toString(mode) + ".\n Suggested mode is: " + Mode.toString(bestMode));
		if (mode === Mode.KANJI && !Utils.isKanjiModeEnabled()) mode = Mode.BYTE;
		switch (mode) {
			case Mode.NUMERIC: return new NumericData(data);
			case Mode.ALPHANUMERIC: return new AlphanumericData(data);
			case Mode.KANJI: return new KanjiData(data);
			case Mode.BYTE: return new ByteData(data);
		}
	}
	/**
	* Builds a list of segments from an array.
	* Array can contain Strings or Objects with segment's info.
	*
	* For each item which is a string, will be generated a segment with the given
	* string and the more appropriate encoding mode.
	*
	* For each item which is an object, will be generated a segment with the given
	* data and mode.
	* Objects must contain at least the property "data".
	* If property "mode" is not present, the more suitable mode will be used.
	*
	* @param  {Array} array Array of objects with segments data
	* @return {Array}       Array of Segments
	*/
	exports.fromArray = function fromArray(array) {
		return array.reduce(function(acc, seg) {
			if (typeof seg === "string") acc.push(buildSingleSegment(seg, null));
			else if (seg.data) acc.push(buildSingleSegment(seg.data, seg.mode));
			return acc;
		}, []);
	};
	/**
	* Builds an optimized sequence of segments from a string,
	* which will produce the shortest possible bitstream.
	*
	* @param  {String} data    Input string
	* @param  {Number} version QR Code version
	* @return {Array}          Array of segments
	*/
	exports.fromString = function fromString(data, version) {
		const graph = buildGraph(buildNodes(getSegmentsFromString(data, Utils.isKanjiModeEnabled())), version);
		const path = dijkstra.find_path(graph.map, "start", "end");
		const optimizedSegs = [];
		for (let i = 1; i < path.length - 1; i++) optimizedSegs.push(graph.table[path[i]].node);
		return exports.fromArray(mergeSegments(optimizedSegs));
	};
	/**
	* Splits a string in various segments with the modes which
	* best represent their content.
	* The produced segments are far from being optimized.
	* The output of this function is only used to estimate a QR Code version
	* which may contain the data.
	*
	* @param  {string} data Input string
	* @return {Array}       Array of segments
	*/
	exports.rawSplit = function rawSplit(data) {
		return exports.fromArray(getSegmentsFromString(data, Utils.isKanjiModeEnabled()));
	};
}));
// node_modules/qrcode/lib/core/qrcode.js
var require_qrcode = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Utils = require_utils$1();
	var ECLevel = require_error_correction_level();
	var BitBuffer = require_bit_buffer();
	var BitMatrix = require_bit_matrix();
	var AlignmentPattern = require_alignment_pattern();
	var FinderPattern = require_finder_pattern();
	var MaskPattern = require_mask_pattern();
	var ECCode = require_error_correction_code();
	var ReedSolomonEncoder = require_reed_solomon_encoder();
	var Version = require_version();
	var FormatInfo = require_format_info();
	var Mode = require_mode();
	var Segments = require_segments();
	/**
	* QRCode for JavaScript
	*
	* modified by Ryan Day for nodejs support
	* Copyright (c) 2011 Ryan Day
	*
	* Licensed under the MIT license:
	*   http://www.opensource.org/licenses/mit-license.php
	*
	//---------------------------------------------------------------------
	// QRCode for JavaScript
	//
	// Copyright (c) 2009 Kazuhiko Arase
	//
	// URL: http://www.d-project.com/
	//
	// Licensed under the MIT license:
	//   http://www.opensource.org/licenses/mit-license.php
	//
	// The word "QR Code" is registered trademark of
	// DENSO WAVE INCORPORATED
	//   http://www.denso-wave.com/qrcode/faqpatent-e.html
	//
	//---------------------------------------------------------------------
	*/
	/**
	* Add finder patterns bits to matrix
	*
	* @param  {BitMatrix} matrix  Modules matrix
	* @param  {Number}    version QR Code version
	*/
	function setupFinderPattern(matrix, version) {
		const size = matrix.size;
		const pos = FinderPattern.getPositions(version);
		for (let i = 0; i < pos.length; i++) {
			const row = pos[i][0];
			const col = pos[i][1];
			for (let r = -1; r <= 7; r++) {
				if (row + r <= -1 || size <= row + r) continue;
				for (let c = -1; c <= 7; c++) {
					if (col + c <= -1 || size <= col + c) continue;
					if (r >= 0 && r <= 6 && (c === 0 || c === 6) || c >= 0 && c <= 6 && (r === 0 || r === 6) || r >= 2 && r <= 4 && c >= 2 && c <= 4) matrix.set(row + r, col + c, true, true);
					else matrix.set(row + r, col + c, false, true);
				}
			}
		}
	}
	/**
	* Add timing pattern bits to matrix
	*
	* Note: this function must be called before {@link setupAlignmentPattern}
	*
	* @param  {BitMatrix} matrix Modules matrix
	*/
	function setupTimingPattern(matrix) {
		const size = matrix.size;
		for (let r = 8; r < size - 8; r++) {
			const value = r % 2 === 0;
			matrix.set(r, 6, value, true);
			matrix.set(6, r, value, true);
		}
	}
	/**
	* Add alignment patterns bits to matrix
	*
	* Note: this function must be called after {@link setupTimingPattern}
	*
	* @param  {BitMatrix} matrix  Modules matrix
	* @param  {Number}    version QR Code version
	*/
	function setupAlignmentPattern(matrix, version) {
		const pos = AlignmentPattern.getPositions(version);
		for (let i = 0; i < pos.length; i++) {
			const row = pos[i][0];
			const col = pos[i][1];
			for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) if (r === -2 || r === 2 || c === -2 || c === 2 || r === 0 && c === 0) matrix.set(row + r, col + c, true, true);
			else matrix.set(row + r, col + c, false, true);
		}
	}
	/**
	* Add version info bits to matrix
	*
	* @param  {BitMatrix} matrix  Modules matrix
	* @param  {Number}    version QR Code version
	*/
	function setupVersionInfo(matrix, version) {
		const size = matrix.size;
		const bits = Version.getEncodedBits(version);
		let row, col, mod;
		for (let i = 0; i < 18; i++) {
			row = Math.floor(i / 3);
			col = i % 3 + size - 8 - 3;
			mod = (bits >> i & 1) === 1;
			matrix.set(row, col, mod, true);
			matrix.set(col, row, mod, true);
		}
	}
	/**
	* Add format info bits to matrix
	*
	* @param  {BitMatrix} matrix               Modules matrix
	* @param  {ErrorCorrectionLevel}    errorCorrectionLevel Error correction level
	* @param  {Number}    maskPattern          Mask pattern reference value
	*/
	function setupFormatInfo(matrix, errorCorrectionLevel, maskPattern) {
		const size = matrix.size;
		const bits = FormatInfo.getEncodedBits(errorCorrectionLevel, maskPattern);
		let i, mod;
		for (i = 0; i < 15; i++) {
			mod = (bits >> i & 1) === 1;
			if (i < 6) matrix.set(i, 8, mod, true);
			else if (i < 8) matrix.set(i + 1, 8, mod, true);
			else matrix.set(size - 15 + i, 8, mod, true);
			if (i < 8) matrix.set(8, size - i - 1, mod, true);
			else if (i < 9) matrix.set(8, 15 - i - 1 + 1, mod, true);
			else matrix.set(8, 15 - i - 1, mod, true);
		}
		matrix.set(size - 8, 8, 1, true);
	}
	/**
	* Add encoded data bits to matrix
	*
	* @param  {BitMatrix}  matrix Modules matrix
	* @param  {Uint8Array} data   Data codewords
	*/
	function setupData(matrix, data) {
		const size = matrix.size;
		let inc = -1;
		let row = size - 1;
		let bitIndex = 7;
		let byteIndex = 0;
		for (let col = size - 1; col > 0; col -= 2) {
			if (col === 6) col--;
			while (true) {
				for (let c = 0; c < 2; c++) if (!matrix.isReserved(row, col - c)) {
					let dark = false;
					if (byteIndex < data.length) dark = (data[byteIndex] >>> bitIndex & 1) === 1;
					matrix.set(row, col - c, dark);
					bitIndex--;
					if (bitIndex === -1) {
						byteIndex++;
						bitIndex = 7;
					}
				}
				row += inc;
				if (row < 0 || size <= row) {
					row -= inc;
					inc = -inc;
					break;
				}
			}
		}
	}
	/**
	* Create encoded codewords from data input
	*
	* @param  {Number}   version              QR Code version
	* @param  {ErrorCorrectionLevel}   errorCorrectionLevel Error correction level
	* @param  {ByteData} data                 Data input
	* @return {Uint8Array}                    Buffer containing encoded codewords
	*/
	function createData(version, errorCorrectionLevel, segments) {
		const buffer = new BitBuffer();
		segments.forEach(function(data) {
			buffer.put(data.mode.bit, 4);
			buffer.put(data.getLength(), Mode.getCharCountIndicator(data.mode, version));
			data.write(buffer);
		});
		const dataTotalCodewordsBits = (Utils.getSymbolTotalCodewords(version) - ECCode.getTotalCodewordsCount(version, errorCorrectionLevel)) * 8;
		if (buffer.getLengthInBits() + 4 <= dataTotalCodewordsBits) buffer.put(0, 4);
		while (buffer.getLengthInBits() % 8 !== 0) buffer.putBit(0);
		const remainingByte = (dataTotalCodewordsBits - buffer.getLengthInBits()) / 8;
		for (let i = 0; i < remainingByte; i++) buffer.put(i % 2 ? 17 : 236, 8);
		return createCodewords(buffer, version, errorCorrectionLevel);
	}
	/**
	* Encode input data with Reed-Solomon and return codewords with
	* relative error correction bits
	*
	* @param  {BitBuffer} bitBuffer            Data to encode
	* @param  {Number}    version              QR Code version
	* @param  {ErrorCorrectionLevel} errorCorrectionLevel Error correction level
	* @return {Uint8Array}                     Buffer containing encoded codewords
	*/
	function createCodewords(bitBuffer, version, errorCorrectionLevel) {
		const totalCodewords = Utils.getSymbolTotalCodewords(version);
		const dataTotalCodewords = totalCodewords - ECCode.getTotalCodewordsCount(version, errorCorrectionLevel);
		const ecTotalBlocks = ECCode.getBlocksCount(version, errorCorrectionLevel);
		const blocksInGroup1 = ecTotalBlocks - totalCodewords % ecTotalBlocks;
		const totalCodewordsInGroup1 = Math.floor(totalCodewords / ecTotalBlocks);
		const dataCodewordsInGroup1 = Math.floor(dataTotalCodewords / ecTotalBlocks);
		const dataCodewordsInGroup2 = dataCodewordsInGroup1 + 1;
		const ecCount = totalCodewordsInGroup1 - dataCodewordsInGroup1;
		const rs = new ReedSolomonEncoder(ecCount);
		let offset = 0;
		const dcData = new Array(ecTotalBlocks);
		const ecData = new Array(ecTotalBlocks);
		let maxDataSize = 0;
		const buffer = new Uint8Array(bitBuffer.buffer);
		for (let b = 0; b < ecTotalBlocks; b++) {
			const dataSize = b < blocksInGroup1 ? dataCodewordsInGroup1 : dataCodewordsInGroup2;
			dcData[b] = buffer.slice(offset, offset + dataSize);
			ecData[b] = rs.encode(dcData[b]);
			offset += dataSize;
			maxDataSize = Math.max(maxDataSize, dataSize);
		}
		const data = new Uint8Array(totalCodewords);
		let index = 0;
		let i, r;
		for (i = 0; i < maxDataSize; i++) for (r = 0; r < ecTotalBlocks; r++) if (i < dcData[r].length) data[index++] = dcData[r][i];
		for (i = 0; i < ecCount; i++) for (r = 0; r < ecTotalBlocks; r++) data[index++] = ecData[r][i];
		return data;
	}
	/**
	* Build QR Code symbol
	*
	* @param  {String} data                 Input string
	* @param  {Number} version              QR Code version
	* @param  {ErrorCorretionLevel} errorCorrectionLevel Error level
	* @param  {MaskPattern} maskPattern     Mask pattern
	* @return {Object}                      Object containing symbol data
	*/
	function createSymbol(data, version, errorCorrectionLevel, maskPattern) {
		let segments;
		if (Array.isArray(data)) segments = Segments.fromArray(data);
		else if (typeof data === "string") {
			let estimatedVersion = version;
			if (!estimatedVersion) {
				const rawSegments = Segments.rawSplit(data);
				estimatedVersion = Version.getBestVersionForData(rawSegments, errorCorrectionLevel);
			}
			segments = Segments.fromString(data, estimatedVersion || 40);
		} else throw new Error("Invalid data");
		const bestVersion = Version.getBestVersionForData(segments, errorCorrectionLevel);
		if (!bestVersion) throw new Error("The amount of data is too big to be stored in a QR Code");
		if (!version) version = bestVersion;
		else if (version < bestVersion) throw new Error("\nThe chosen QR Code version cannot contain this amount of data.\nMinimum version required to store current data is: " + bestVersion + ".\n");
		const dataBits = createData(version, errorCorrectionLevel, segments);
		const modules = new BitMatrix(Utils.getSymbolSize(version));
		setupFinderPattern(modules, version);
		setupTimingPattern(modules);
		setupAlignmentPattern(modules, version);
		setupFormatInfo(modules, errorCorrectionLevel, 0);
		if (version >= 7) setupVersionInfo(modules, version);
		setupData(modules, dataBits);
		if (isNaN(maskPattern)) maskPattern = MaskPattern.getBestMask(modules, setupFormatInfo.bind(null, modules, errorCorrectionLevel));
		MaskPattern.applyMask(maskPattern, modules);
		setupFormatInfo(modules, errorCorrectionLevel, maskPattern);
		return {
			modules,
			version,
			errorCorrectionLevel,
			maskPattern,
			segments
		};
	}
	/**
	* QR Code
	*
	* @param {String | Array} data                 Input data
	* @param {Object} options                      Optional configurations
	* @param {Number} options.version              QR Code version
	* @param {String} options.errorCorrectionLevel Error correction level
	* @param {Function} options.toSJISFunc         Helper func to convert utf8 to sjis
	*/
	exports.create = function create(data, options) {
		if (typeof data === "undefined" || data === "") throw new Error("No input text");
		let errorCorrectionLevel = ECLevel.M;
		let version;
		let mask;
		if (typeof options !== "undefined") {
			errorCorrectionLevel = ECLevel.from(options.errorCorrectionLevel, ECLevel.M);
			version = Version.from(options.version);
			mask = MaskPattern.from(options.maskPattern);
			if (options.toSJISFunc) Utils.setToSJISFunction(options.toSJISFunc);
		}
		return createSymbol(data, version, errorCorrectionLevel, mask);
	};
}));
// node_modules/qrcode/lib/renderer/utils.js
var require_utils = /* @__PURE__ */ __commonJSMin(((exports) => {
	function hex2rgba(hex) {
		if (typeof hex === "number") hex = hex.toString();
		if (typeof hex !== "string") throw new Error("Color should be defined as hex string");
		let hexCode = hex.slice().replace("#", "").split("");
		if (hexCode.length < 3 || hexCode.length === 5 || hexCode.length > 8) throw new Error("Invalid hex color: " + hex);
		if (hexCode.length === 3 || hexCode.length === 4) hexCode = Array.prototype.concat.apply([], hexCode.map(function(c) {
			return [c, c];
		}));
		if (hexCode.length === 6) hexCode.push("F", "F");
		const hexValue = parseInt(hexCode.join(""), 16);
		return {
			r: hexValue >> 24 & 255,
			g: hexValue >> 16 & 255,
			b: hexValue >> 8 & 255,
			a: hexValue & 255,
			hex: "#" + hexCode.slice(0, 6).join("")
		};
	}
	exports.getOptions = function getOptions(options) {
		if (!options) options = {};
		if (!options.color) options.color = {};
		const margin = typeof options.margin === "undefined" || options.margin === null || options.margin < 0 ? 4 : options.margin;
		const width = options.width && options.width >= 21 ? options.width : void 0;
		const scale = options.scale || 4;
		return {
			width,
			scale: width ? 4 : scale,
			margin,
			color: {
				dark: hex2rgba(options.color.dark || "#000000ff"),
				light: hex2rgba(options.color.light || "#ffffffff")
			},
			type: options.type,
			rendererOpts: options.rendererOpts || {}
		};
	};
	exports.getScale = function getScale(qrSize, opts) {
		return opts.width && opts.width >= qrSize + opts.margin * 2 ? opts.width / (qrSize + opts.margin * 2) : opts.scale;
	};
	exports.getImageWidth = function getImageWidth(qrSize, opts) {
		const scale = exports.getScale(qrSize, opts);
		return Math.floor((qrSize + opts.margin * 2) * scale);
	};
	exports.qrToImageData = function qrToImageData(imgData, qr, opts) {
		const size = qr.modules.size;
		const data = qr.modules.data;
		const scale = exports.getScale(size, opts);
		const symbolSize = Math.floor((size + opts.margin * 2) * scale);
		const scaledMargin = opts.margin * scale;
		const palette = [opts.color.light, opts.color.dark];
		for (let i = 0; i < symbolSize; i++) for (let j = 0; j < symbolSize; j++) {
			let posDst = (i * symbolSize + j) * 4;
			let pxColor = opts.color.light;
			if (i >= scaledMargin && j >= scaledMargin && i < symbolSize - scaledMargin && j < symbolSize - scaledMargin) {
				const iSrc = Math.floor((i - scaledMargin) / scale);
				const jSrc = Math.floor((j - scaledMargin) / scale);
				pxColor = palette[data[iSrc * size + jSrc] ? 1 : 0];
			}
			imgData[posDst++] = pxColor.r;
			imgData[posDst++] = pxColor.g;
			imgData[posDst++] = pxColor.b;
			imgData[posDst] = pxColor.a;
		}
	};
}));
// node_modules/qrcode/lib/renderer/canvas.js
var require_canvas = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Utils = require_utils();
	function clearCanvas(ctx, canvas, size) {
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		if (!canvas.style) canvas.style = {};
		canvas.height = size;
		canvas.width = size;
		canvas.style.height = size + "px";
		canvas.style.width = size + "px";
	}
	function getCanvasElement() {
		try {
			return document.createElement("canvas");
		} catch (e) {
			throw new Error("You need to specify a canvas element");
		}
	}
	exports.render = function render(qrData, canvas, options) {
		let opts = options;
		let canvasEl = canvas;
		if (typeof opts === "undefined" && (!canvas || !canvas.getContext)) {
			opts = canvas;
			canvas = void 0;
		}
		if (!canvas) canvasEl = getCanvasElement();
		opts = Utils.getOptions(opts);
		const size = Utils.getImageWidth(qrData.modules.size, opts);
		const ctx = canvasEl.getContext("2d");
		const image = ctx.createImageData(size, size);
		Utils.qrToImageData(image.data, qrData, opts);
		clearCanvas(ctx, canvasEl, size);
		ctx.putImageData(image, 0, 0);
		return canvasEl;
	};
	exports.renderToDataURL = function renderToDataURL(qrData, canvas, options) {
		let opts = options;
		if (typeof opts === "undefined" && (!canvas || !canvas.getContext)) {
			opts = canvas;
			canvas = void 0;
		}
		if (!opts) opts = {};
		const canvasEl = exports.render(qrData, canvas, opts);
		const type = opts.type || "image/png";
		const rendererOpts = opts.rendererOpts || {};
		return canvasEl.toDataURL(type, rendererOpts.quality);
	};
}));
// node_modules/qrcode/lib/renderer/svg-tag.js
var require_svg_tag = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Utils = require_utils();
	function getColorAttrib(color, attrib) {
		const alpha = color.a / 255;
		const str = attrib + "=\"" + color.hex + "\"";
		return alpha < 1 ? str + " " + attrib + "-opacity=\"" + alpha.toFixed(2).slice(1) + "\"" : str;
	}
	function svgCmd(cmd, x, y) {
		let str = cmd + x;
		if (typeof y !== "undefined") str += " " + y;
		return str;
	}
	function qrToPath(data, size, margin) {
		let path = "";
		let moveBy = 0;
		let newRow = false;
		let lineLength = 0;
		for (let i = 0; i < data.length; i++) {
			const col = Math.floor(i % size);
			const row = Math.floor(i / size);
			if (!col && !newRow) newRow = true;
			if (data[i]) {
				lineLength++;
				if (!(i > 0 && col > 0 && data[i - 1])) {
					path += newRow ? svgCmd("M", col + margin, .5 + row + margin) : svgCmd("m", moveBy, 0);
					moveBy = 0;
					newRow = false;
				}
				if (!(col + 1 < size && data[i + 1])) {
					path += svgCmd("h", lineLength);
					lineLength = 0;
				}
			} else moveBy++;
		}
		return path;
	}
	exports.render = function render(qrData, options, cb) {
		const opts = Utils.getOptions(options);
		const size = qrData.modules.size;
		const data = qrData.modules.data;
		const qrcodesize = size + opts.margin * 2;
		const bg = !opts.color.light.a ? "" : "<path " + getColorAttrib(opts.color.light, "fill") + " d=\"M0 0h" + qrcodesize + "v" + qrcodesize + "H0z\"/>";
		const path = "<path " + getColorAttrib(opts.color.dark, "stroke") + " d=\"" + qrToPath(data, size, opts.margin) + "\"/>";
		const viewBox = "viewBox=\"0 0 " + qrcodesize + " " + qrcodesize + "\"";
		const svgTag = "<svg xmlns=\"http://www.w3.org/2000/svg\" " + (!opts.width ? "" : "width=\"" + opts.width + "\" height=\"" + opts.width + "\" ") + viewBox + " shape-rendering=\"crispEdges\">" + bg + path + "</svg>\n";
		if (typeof cb === "function") cb(null, svgTag);
		return svgTag;
	};
}));
// src/components/StatusPrimitives.tsx
var import_browser = /* @__PURE__ */ __toESM((/* @__PURE__ */ __commonJSMin(((exports) => {
	var canPromise = require_can_promise();
	var QRCode = require_qrcode();
	var CanvasRenderer = require_canvas();
	var SvgRenderer = require_svg_tag();
	function renderCanvas(renderFunc, canvas, text, opts, cb) {
		const args = [].slice.call(arguments, 1);
		const argsNum = args.length;
		const isLastArgCb = typeof args[argsNum - 1] === "function";
		if (!isLastArgCb && !canPromise()) throw new Error("Callback required as last argument");
		if (isLastArgCb) {
			if (argsNum < 2) throw new Error("Too few arguments provided");
			if (argsNum === 2) {
				cb = text;
				text = canvas;
				canvas = opts = void 0;
			} else if (argsNum === 3) {
				if (canvas.getContext && typeof cb === "undefined") {
					cb = opts;
					opts = void 0;
				} else {
					cb = opts;
					opts = text;
					text = canvas;
					canvas = void 0;
				}
			}
		} else {
			if (argsNum < 1) throw new Error("Too few arguments provided");
			if (argsNum === 1) {
				text = canvas;
				canvas = opts = void 0;
			} else if (argsNum === 2 && !canvas.getContext) {
				opts = text;
				text = canvas;
				canvas = void 0;
			}
			return new Promise(function(resolve, reject) {
				try {
					resolve(renderFunc(QRCode.create(text, opts), canvas, opts));
				} catch (e) {
					reject(e);
				}
			});
		}
		try {
			const data = QRCode.create(text, opts);
			cb(null, renderFunc(data, canvas, opts));
		} catch (e) {
			cb(e);
		}
	}
	exports.create = QRCode.create;
	exports.toCanvas = renderCanvas.bind(null, CanvasRenderer.render);
	exports.toDataURL = renderCanvas.bind(null, CanvasRenderer.renderToDataURL);
	exports.toString = renderCanvas.bind(null, function(data, _, opts) {
		return SvgRenderer.render(data, opts);
	});
})))(), 1);
var TONE_DOT_CLASSES = {
	success: {
		dot: "bg-[#10B981]",
		ring: "bg-[#10B981]/65"
	},
	warning: {
		dot: "bg-[#F59E0B]",
		ring: "bg-[#F59E0B]/65"
	},
	cyan: {
		dot: "bg-[var(--md-primary-container)]",
		ring: "bg-[var(--md-primary)]/70"
	},
	error: {
		dot: "bg-[#F43F5E]",
		ring: "bg-[#F43F5E]/60"
	},
	muted: {
		dot: "bg-[#71717A]/80",
		ring: "bg-[#71717A]/40"
	}
};
var PulseStatusDot = ({ active = false, tone = "muted", size = "sm", label, className = "" }) => {
	const palette = TONE_DOT_CLASSES[tone];
	const dim = size === "md" ? "h-2.5 w-2.5" : "h-2 w-2";
	return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
		className: `relative inline-flex shrink-0 items-center justify-center ${dim} ${className}`,
		role: label ? "status" : void 0,
		"aria-label": label,
		"aria-hidden": label ? void 0 : true,
		"data-status-active": active ? "true" : "false",
		children: [active && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
			"aria-hidden": "true",
			className: `cuyara-pulse-ring absolute inset-0 rounded-full ${palette.ring}`
		}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { className: `relative inline-flex rounded-full ${dim} ${palette.dot}` })]
	});
};
var BotConnectionStateBadge = ({ state, isMock, language = "id", sessionExists, authSessionStatus, runtimeState, unifiedConnectionState, stoppedByUser, desiredState }) => {
	const mockSuffix = isMock ? " (Mock)" : "";
	if (unifiedConnectionState === "SESSION_RESTORING" && state !== "CONNECTED" && state !== "NETWORK_OFFLINE" && state !== "LOGGED_OUT") return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
		className: "inline-flex items-center gap-2 text-xs font-medium text-[var(--md-primary)]",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, {
				active: true,
				tone: "cyan"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, {
				className: "h-3.5 w-3.5 shrink-0 animate-spin",
				"aria-hidden": "true"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [language === "id" ? "Memulihkan sesi tersimpan" : "Restoring saved session", mockSuffix] })
		]
	});
	if (unifiedConnectionState === "RECOVERY_FAILED" && state !== "CONNECTED") return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
		className: "inline-flex items-center gap-1.5 text-xs font-medium text-[#9F1239] dark:text-[#FB7185]",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, { tone: "error" }),
			/* @__PURE__ */ import_jsx_runtime.jsx(CircleX, {
				className: "h-3.5 w-3.5 shrink-0",
				"aria-hidden": "true"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Pemulihan terhambat" : "Recovery failed" })
		]
	});
	switch (state) {
		case "CONNECTED": {
			const isBotRunning = !runtimeState || runtimeState === "RUNNING";
			return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
				className: "inline-flex items-center gap-2 text-xs font-medium text-[#065F46] dark:text-[#34D399]",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, {
						active: true,
						tone: isMock ? "warning" : "success"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, {
						className: "h-3.5 w-3.5 shrink-0",
						"aria-hidden": "true"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [language === "id" ? isBotRunning ? "Terhubung · Bot sedang berjalan" : "Terhubung" : isBotRunning ? "Connected · Bot running" : "Connected", mockSuffix] })
				]
			});
		}
		case "QR_REQUIRED": return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
			className: "inline-flex items-center gap-1.5 text-xs font-medium text-[#92400E] dark:text-[#FBBF24]",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, {
					active: true,
					tone: "warning"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx(QrCode, {
					className: "h-3.5 w-3.5 shrink-0",
					"aria-hidden": "true"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [language === "id" ? "Menunggu pairing (Scan QR)" : "Waiting for pairing (Scan QR)", mockSuffix] })
			]
		});
		case "PAIRING_CODE_REQUIRED": return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
			className: "inline-flex items-center gap-1.5 text-xs font-medium text-[#92400E] dark:text-[#FBBF24]",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, {
					active: true,
					tone: "warning"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx(QrCode, {
					className: "h-3.5 w-3.5 shrink-0",
					"aria-hidden": "true"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [language === "id" ? "Menunggu pairing (Kode)" : "Waiting for pairing (Code)", mockSuffix] })
			]
		});
		case "CONNECTING":
		case "RECONNECTING": return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
			className: "inline-flex items-center gap-2 text-xs font-medium text-[var(--md-primary)]",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, {
					active: true,
					tone: "cyan"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, {
					className: "h-3.5 w-3.5 shrink-0 animate-spin",
					"aria-hidden": "true"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [state === "RECONNECTING" ? language === "id" ? "Menghubungkan ulang otomatis" : "Auto-reconnecting" : language === "id" ? "Sedang menghubungkan" : "Connecting", mockSuffix] })
			]
		});
		case "NETWORK_OFFLINE": return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
			className: "inline-flex items-center gap-2 text-xs font-medium text-[#92400E] dark:text-[#FBBF24]",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, {
					active: true,
					tone: "warning"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx(WifiOff, {
					className: "h-3.5 w-3.5 shrink-0",
					"aria-hidden": "true"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [language === "id" ? "Menunggu jaringan · Sesi aman" : "Waiting for network · Session saved", mockSuffix] })
			]
		});
		case "LOGGED_OUT": return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
			className: "inline-flex items-center gap-1.5 text-xs font-medium text-[#92400E] dark:text-[#FBBF24]",
			children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
				className: "h-3.5 w-3.5 shrink-0",
				"aria-hidden": "true"
			}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Belum terhubung (Sesi keluar)" : "Not connected (Logged out)" })]
		});
		case "ERROR": return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
			className: "inline-flex items-center gap-1.5 text-xs font-medium text-[#9F1239] dark:text-[#FB7185]",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, { tone: "error" }),
				/* @__PURE__ */ import_jsx_runtime.jsx(CircleX, {
					className: "h-3.5 w-3.5 shrink-0",
					"aria-hidden": "true"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Gagal menghubungkan" : "Connection failed" })
			]
		});
		default: {
			const hasSavedSession = Boolean(sessionExists === true || authSessionStatus === "AUTH_SESSION_VALID" || authSessionStatus === "AUTH_SESSION_PRESENT" || authSessionStatus === "AUTH_SESSION_RESTORING");
			if (hasSavedSession && Boolean(stoppedByUser === true || desiredState === "STOPPED" || unifiedConnectionState === "STOPPED" && desiredState !== "STARTED")) return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
				className: "inline-flex items-center gap-1.5 text-xs font-medium text-[var(--md-on-surface-variant)]",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, { tone: "muted" }),
					/* @__PURE__ */ import_jsx_runtime.jsx(Square, {
						className: "h-3.5 w-3.5 shrink-0",
						"aria-hidden": "true"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Bot dihentikan · Sesi tersimpan" : "Bot stopped · Session saved" })
				]
			});
			return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
				className: "inline-flex items-center gap-1.5 text-xs font-medium text-[var(--md-on-surface-variant)]",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, { tone: hasSavedSession ? "warning" : "muted" }),
					/* @__PURE__ */ import_jsx_runtime.jsx(Square, {
						className: "h-3.5 w-3.5 shrink-0",
						"aria-hidden": "true"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? hasSavedSession ? "Koneksi terputus · Sesi tersimpan" : "Belum terhubung" : hasSavedSession ? "Disconnected · Session saved" : "Not connected" })
				]
			});
		}
	}
};
/**
* Generates an ISO/IEC 18004 scannable QR code SVG directly from Baileys' `qr` payload.
*/
var ScannableQrSvg = ({ payload, label, expired = false }) => {
	const matrix = import_react.useMemo(() => {
		if (!payload) return null;
		try {
			const qr = import_browser.create(payload, { errorCorrectionLevel: "M" });
			return {
				size: qr.modules.size,
				data: qr.modules.data
			};
		} catch {
			return null;
		}
	}, [payload]);
	if (!matrix) return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: "flex h-[216px] w-[216px] items-center justify-center rounded-xl border border-dashed border-black/[0.1] dark:border-white/[0.1] bg-[var(--md-surface)] p-4 text-center text-xs text-[var(--md-on-surface-variant)]",
		children: "Invalid QR payload"
	});
	const { size, data } = matrix;
	const quietZone = 2;
	const totalSize = size + 4;
	const filledRects = [];
	for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) if (data[y * size + x]) filledRects.push({
		x: x + quietZone,
		y: y + quietZone
	});
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: `relative inline-flex flex-col items-center gap-2 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-[#FFFFFF] p-3 transition-opacity ${expired ? "opacity-45" : "opacity-100"}`,
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
			width: "196",
			height: "196",
			viewBox: `0 0 ${totalSize} ${totalSize}`,
			role: "img",
			"aria-label": `Scannable WhatsApp QR code for ${label}`,
			shapeRendering: "crispEdges",
			children: [/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
				width: totalSize,
				height: totalSize,
				fill: "#FFFFFF"
			}), filledRects.map((cell) => /* @__PURE__ */ import_jsx_runtime.jsx("rect", {
				x: cell.x,
				y: cell.y,
				width: 1,
				height: 1,
				fill: "#030303"
			}, `${cell.x}-${cell.y}`))]
		})
	});
};
// src/components/AppMark.tsx
var AppMark = ({ size = 32, glow = false, pulseActive = false, pulseTone = "warning", className = "" }) => {
	const gradId = import_react.useId();
	return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
		className: `relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-[var(--md-outline)] bg-[var(--md-surface-dim)] ${glow ? "shadow-[0_0_24px_var(--md-ambient-a),inset_0_1px_0_rgba(255,255,255,0.14)]" : "shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"} ${className}`,
		style: {
			width: size,
			height: size
		},
		"aria-hidden": "true",
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
			viewBox: "0 0 40 40",
			width: Math.round(size * .78),
			height: Math.round(size * .78),
			fill: "none",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsx("defs", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("linearGradient", {
					id: gradId,
					x1: "6",
					y1: "6",
					x2: "34",
					y2: "34",
					gradientUnits: "userSpaceOnUse",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("stop", {
							offset: "0%",
							style: { stopColor: "var(--md-primary)" }
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("stop", {
							offset: "55%",
							style: { stopColor: "var(--md-tertiary)" }
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("stop", {
							offset: "100%",
							style: { stopColor: "var(--md-primary-container)" }
						})
					]
				}) }),
				/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
					cx: "20",
					cy: "20",
					r: "12",
					stroke: `url(#${gradId})`,
					strokeWidth: "3.2",
					strokeDasharray: "16 6",
					strokeLinecap: "round"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("path", {
					d: "M11.5 20C13.8 15.8 16.7 14 20 14C23.3 14 26.2 15.8 28.5 20C26.2 24.2 23.3 26 20 26C16.7 26 13.8 24.2 11.5 20Z",
					style: { stroke: "var(--md-on-surface)" },
					strokeWidth: "1.9",
					strokeLinejoin: "round"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("circle", {
					cx: "20",
					cy: "20",
					r: "2.7",
					style: { fill: pulseActive ? "var(--md-primary)" : "var(--md-tertiary)" },
					className: pulseActive ? "cuyara-mark-pulse" : void 0
				})
			]
		}), pulseActive && /* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, {
			active: true,
			tone: pulseTone,
			size: "sm",
			className: "absolute right-0.5 top-0.5 ring-2 ring-[var(--md-surface-dim)] rounded-full"
		})]
	});
};
// src/components/MaterialYouPalettePicker.tsx
function MaterialYouPalettePicker({ value, language, onChange }) {
	const [open, setOpen] = import_react.useState(false);
	const rootRef = import_react.useRef(null);
	const triggerRef = import_react.useRef(null);
	const panelId = import_react.useId();
	const isId = language === "id";
	const activeSeed = MATERIAL_YOU_SEEDS.find((seed) => seed.id === value) ?? MATERIAL_YOU_SEEDS[0];
	import_react.useEffect(() => {
		if (!open) return;
		const handlePointerDown = (event) => {
			if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
		};
		const handleKeyDown = (event) => {
			if (event.key === "Escape") {
				event.stopPropagation();
				setOpen(false);
				triggerRef.current?.focus();
			}
		};
		const pointerEventName = typeof window !== "undefined" && "PointerEvent" in window ? "pointerdown" : "mousedown";
		window.addEventListener(pointerEventName, handlePointerDown);
		window.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener(pointerEventName, handlePointerDown);
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [open]);
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		ref: rootRef,
		className: "relative shrink-0",
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
			ref: triggerRef,
			type: "button",
			onClick: () => setOpen((prev) => !prev),
			"aria-label": isId ? "Pilih palet warna Material You" : "Choose Material You palette",
			title: `${isId ? "Tema" : "Theme"}: ${isId ? activeSeed.labelId : activeSeed.labelEn}`,
			"aria-expanded": open,
			"aria-haspopup": "dialog",
			"aria-controls": open ? panelId : void 0,
			className: `inline-flex h-9 w-9 sm:w-auto sm:px-2.5 items-center justify-center gap-1.5 rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${open ? "border-[var(--md-outline)] bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]" : "border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/75 text-[var(--md-on-surface-variant)] hover:border-[var(--md-outline)] hover:text-[var(--md-on-surface)]"}`,
			children: [/* @__PURE__ */ import_jsx_runtime.jsx(Palette, {
				className: "h-4 w-4 text-[var(--md-primary)]",
				"aria-hidden": "true"
			}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
				className: "hidden sm:inline-block h-2.5 w-2.5 rounded-full ring-1 ring-black/15 dark:ring-white/25",
				style: { backgroundColor: activeSeed.primarySwatch },
				"aria-hidden": "true"
			})]
		}), open && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			id: panelId,
			role: "dialog",
			"aria-label": isId ? "Palet Liquid Glass × Material You" : "Liquid Glass × Material You Palettes",
			className: "absolute right-0 z-40 mt-2 w-60 rounded-[24px] lg-modal-glass p-2.5",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "px-2.5 pt-1 pb-2 border-b border-[var(--md-outline-variant)]",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "font-display text-xs font-bold text-[var(--md-on-surface)]",
					children: isId ? "Material You × Glass" : "Material You × Glass"
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "mt-0.5 text-[11px] text-[var(--md-on-surface-variant)]",
					children: isId ? "Warna tonal dinamis" : "Dynamic tonal accent seed"
				})]
			}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "mt-1.5 space-y-1",
				children: MATERIAL_YOU_SEEDS.map((seed) => {
					const active = seed.id === value;
					return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						"aria-pressed": active,
						onClick: () => {
							onChange(seed.id);
							setOpen(false);
							triggerRef.current?.focus();
						},
						className: `flex w-full items-center gap-3 rounded-full px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${active ? "m3-active-pill font-semibold" : "text-[var(--md-on-surface-variant)] hover:bg-black/[0.045] dark:hover:bg-white/[0.06] hover:text-[var(--md-on-surface)] border border-transparent"}`,
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "relative flex h-6 w-6 shrink-0 overflow-hidden rounded-full ring-1 ring-black/15 dark:ring-white/20",
								"aria-hidden": "true",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "h-full w-1/2",
									style: { backgroundColor: seed.primarySwatch }
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "h-full w-1/2",
									style: { backgroundColor: seed.containerSwatch }
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "flex-1 truncate",
								children: isId ? seed.labelId : seed.labelEn
							}),
							active && /* @__PURE__ */ import_jsx_runtime.jsx(Check, {
								className: "h-3.5 w-3.5 shrink-0 text-[var(--md-primary)]",
								"aria-hidden": "true"
							})
						]
					}, seed.id);
				})
			})]
		})]
	});
}
// src/components/MobileQuickActionsSheet.tsx
function MobileQuickActionsSheet({ open, onClose, language, experienceMode, themeMode, materialYouSeed, backgroundGuardReady, backgroundGuardLabel, hasUpdate, latestVersion, checkingUpdate, isAdmin, sessionLabel, sessionKind, canLockOwner, authUsername, onChangeSeed, onChangeMode, onChangeThemeMode, onChangeLanguage, onOpenInspector, onOpenSettings, onOpenBackgroundGuard, onCheckUpdate, onOpenGuide, onOpenAdminUsers, onLockOwner, onLogout }) {
	const sheetRef = import_react.useRef(null);
	const isId = language === "id";
	useDialogAccessibility({
		open,
		onClose,
		containerRef: sheetRef,
		closeOnEscape: true
	});
	if (!open) return null;
	const runAndClose = (fn) => {
		onClose();
		fn();
	};
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: "fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[6px] lg:hidden",
		role: "presentation",
		onClick: onClose,
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			ref: sheetRef,
			role: "dialog",
			"aria-modal": "true",
			"aria-label": isId ? "Kontrol Cepat & Tampilan" : "Quick Controls & Appearance",
			tabIndex: -1,
			onClick: (e) => e.stopPropagation(),
			className: "w-full max-w-lg max-h-[86dvh] overflow-y-auto rounded-t-[28px] lg-modal-glass px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] focus:outline-none",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "mx-auto mb-3 h-1 w-10 rounded-full bg-black/15 dark:bg-white/20",
					"aria-hidden": "true"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center justify-between gap-3 pb-3 border-b border-[var(--md-outline-variant)]",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "font-display text-base font-bold text-[var(--md-on-surface)]",
							children: isId ? "Kontrol Cepat" : "Quick Controls"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: isId ? "Tema, mode kerja, dan alat sistem" : "Theme, workspace mode, and tools"
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: onClose,
						"aria-label": isId ? "Tutup kontrol cepat" : "Close quick controls",
						className: "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(X, {
							className: "h-4 w-4",
							"aria-hidden": "true"
						})
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mt-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mb-2 text-xs font-medium text-[var(--md-on-surface-variant)]",
						children: isId ? "Tampilan" : "Appearance"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-2 gap-1 rounded-full bg-black/[0.06] dark:bg-black/25 p-1 text-xs",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							"aria-pressed": themeMode === "light",
							onClick: () => onChangeThemeMode("light"),
							className: `inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${themeMode === "light" ? "bg-[var(--md-primary)] text-[var(--md-on-primary)] shadow-sm" : "text-[var(--md-on-surface-variant)]"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Sun, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Terang" : "Light" })]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							"aria-pressed": themeMode === "dark",
							onClick: () => onChangeThemeMode("dark"),
							className: `inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${themeMode === "dark" ? "bg-[var(--md-primary)] text-[var(--md-on-primary)] shadow-sm" : "text-[var(--md-on-surface-variant)]"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Moon, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Gelap" : "Dark" })]
						})]
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mt-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mb-2.5 text-xs font-medium text-[var(--md-on-surface-variant)]",
						children: isId ? "Palet Material You" : "Material You Palette"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "flex items-center gap-2 overflow-x-auto pb-1",
						children: MATERIAL_YOU_SEEDS.map((seed) => {
							const active = seed.id === materialYouSeed;
							return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								"aria-pressed": active,
								onClick: () => onChangeSeed(seed.id),
								className: `inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${active ? "m3-active-pill font-semibold" : "border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]/80 text-[var(--md-on-surface-variant)]"}`,
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "relative flex h-5 w-5 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10 dark:ring-white/25",
										"aria-hidden": "true",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "h-full w-1/2",
											style: { backgroundColor: seed.primarySwatch }
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "h-full w-1/2",
											style: { backgroundColor: seed.containerSwatch }
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "whitespace-nowrap",
										children: isId ? seed.labelId : seed.labelEn
									}),
									active && /* @__PURE__ */ import_jsx_runtime.jsx(Check, {
										className: "h-3.5 w-3.5 text-[var(--md-primary)]",
										"aria-hidden": "true"
									})
								]
							}, seed.id);
						})
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mt-4 grid grid-cols-2 gap-2.5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-[20px] bg-[var(--md-surface-container-low)]/85 p-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "px-2 pb-1.5 text-[11px] font-medium text-[var(--md-on-surface-muted)]",
							children: isId ? "Mode Layar" : "Mode"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-2 gap-1 rounded-full bg-black/[0.06] dark:bg-black/25 p-0.5 text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								"aria-pressed": experienceMode === "BEGINNER",
								onClick: () => onChangeMode("BEGINNER"),
								className: `min-h-[34px] rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${experienceMode === "BEGINNER" ? "bg-[var(--md-primary)] text-[var(--md-on-primary)]" : "text-[var(--md-on-surface-variant)]"}`,
								children: isId ? "Pemula" : "Guided"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								"aria-pressed": experienceMode === "ADVANCED",
								onClick: () => onChangeMode("ADVANCED"),
								className: `min-h-[34px] rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${experienceMode === "ADVANCED" ? "bg-[var(--md-primary)] text-[var(--md-on-primary)]" : "text-[var(--md-on-surface-variant)]"}`,
								children: isId ? "Teknis" : "Tech"
							})]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-[20px] bg-[var(--md-surface-container-low)]/85 p-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "px-2 pb-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--md-on-surface-muted)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Languages, {
								className: "h-3 w-3 text-[var(--md-primary)]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Bahasa" : "Language" })]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-2 gap-1 rounded-full bg-black/[0.06] dark:bg-black/25 p-0.5 text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								"aria-pressed": language === "id",
								onClick: () => onChangeLanguage("id"),
								className: `min-h-[34px] rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${language === "id" ? "bg-[var(--md-primary)] text-[var(--md-on-primary)]" : "text-[var(--md-on-surface-variant)]"}`,
								children: "ID"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								"aria-pressed": language === "en",
								onClick: () => onChangeLanguage("en"),
								className: `min-h-[34px] rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75 ${language === "en" ? "bg-[var(--md-primary)] text-[var(--md-on-primary)]" : "text-[var(--md-on-surface-variant)]"}`,
								children: "EN"
							})]
						})]
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mt-4 grid grid-cols-2 gap-2.5",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => runAndClose(onOpenSettings),
							className: "flex min-h-[54px] items-center gap-3 rounded-[20px] bg-[var(--md-surface-container-low)]/85 px-3.5 py-3 text-left transition-colors hover:bg-[var(--md-surface-container-high)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--md-secondary-container)] text-[var(--md-primary)]",
								children: /* @__PURE__ */ import_jsx_runtime.jsx(Settings, {
									className: "h-4 w-4",
									"aria-hidden": "true"
								})
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block truncate text-xs font-semibold text-[var(--md-on-surface)]",
									children: isId ? "Setelan & Blur" : "Settings & Blur"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block truncate text-[11px] text-[var(--md-on-surface-muted)]",
									children: isId ? "Kaca & ambient" : "Glass & glow"
								})]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => runAndClose(onOpenInspector),
							className: "flex min-h-[54px] items-center gap-3 rounded-[20px] bg-[var(--md-surface-container-low)]/85 px-3.5 py-3 text-left transition-colors hover:bg-[var(--md-surface-container-high)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--md-secondary-container)] text-[var(--md-primary)]",
								children: /* @__PURE__ */ import_jsx_runtime.jsx(Activity, {
									className: "h-4 w-4",
									"aria-hidden": "true"
								})
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block truncate text-xs font-semibold text-[var(--md-on-surface)]",
									children: "Inspector"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block truncate text-[11px] text-[var(--md-on-surface-muted)]",
									children: isId ? "Diagnostik teknis" : "Live diagnostics"
								})]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => runAndClose(onOpenBackgroundGuard),
							className: "flex min-h-[54px] items-center gap-3 rounded-[20px] bg-[var(--md-surface-container-low)]/85 px-3.5 py-3 text-left transition-colors hover:bg-[var(--md-surface-container-high)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: `flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${backgroundGuardReady ? "bg-[#10B981]/15 text-[#065F46] dark:text-[#34D399]" : "bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]"}`,
								children: /* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
									className: "h-4 w-4",
									"aria-hidden": "true"
								})
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block truncate text-xs font-semibold text-[var(--md-on-surface)]",
									children: backgroundGuardLabel
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: `block truncate text-[11px] font-medium ${backgroundGuardReady ? "text-[#065F46] dark:text-[#34D399]" : "text-[#92400E] dark:text-[#FBBF24]"}`,
									children: backgroundGuardReady ? isId ? "Siap" : "Ready" : isId ? "Perlu dicek" : "Needs setup"
								})]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => runAndClose(onCheckUpdate),
							className: "flex min-h-[54px] items-center gap-3 rounded-[20px] bg-[var(--md-surface-container-low)]/85 px-3.5 py-3 text-left transition-colors hover:bg-[var(--md-surface-container-high)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: `relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${hasUpdate ? "bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]" : "bg-[var(--md-secondary-container)] text-[var(--md-primary)]"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(BellRing, {
									className: `h-4 w-4 ${checkingUpdate ? "animate-pulse" : ""}`,
									"aria-hidden": "true"
								}), hasUpdate && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#F43F5E]",
									"aria-hidden": "true"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block truncate text-xs font-semibold text-[var(--md-on-surface)]",
									children: isId ? "Cek Update" : "Updates"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: `block truncate text-[11px] ${hasUpdate ? "text-[#92400E] dark:text-[#FBBF24] font-medium" : "text-[var(--md-on-surface-muted)]"}`,
									children: hasUpdate && latestVersion ? `v${latestVersion}` : isId ? "Versi rilis" : "Check release"
								})]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => runAndClose(onOpenGuide),
							className: "flex min-h-[54px] items-center gap-3 rounded-[20px] bg-[var(--md-surface-container-low)]/85 px-3.5 py-3 text-left transition-colors hover:bg-[var(--md-surface-container-high)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--md-secondary-container)] text-[var(--md-primary)]",
								children: /* @__PURE__ */ import_jsx_runtime.jsx(BookOpen, {
									className: "h-4 w-4",
									"aria-hidden": "true"
								})
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block truncate text-xs font-semibold text-[var(--md-on-surface)]",
									children: isId ? "Panduan" : "Guide"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block truncate text-[11px] text-[var(--md-on-surface-muted)]",
									children: isId ? "Mulai cepat" : "Quick start"
								})]
							})]
						}),
						isAdmin && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => runAndClose(onOpenAdminUsers),
							className: "flex min-h-[54px] items-center gap-3 rounded-[20px] bg-[var(--md-surface-container-low)]/85 px-3.5 py-3 text-left transition-colors hover:bg-[var(--md-surface-container-high)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--md-secondary-container)] text-[var(--md-primary)]",
								children: /* @__PURE__ */ import_jsx_runtime.jsx(Users, {
									className: "h-4 w-4",
									"aria-hidden": "true"
								})
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block truncate text-xs font-semibold text-[var(--md-on-surface)]",
									children: isId ? "Kelola Akun" : "Users"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block truncate text-[11px] text-[var(--md-on-surface-muted)]",
									children: "Admin"
								})]
							})]
						})
					]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--md-outline-variant)]",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "inline-flex items-center gap-1.5 rounded-full bg-[var(--md-surface-container-low)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface-variant)]",
							children: [sessionKind === "remote" ? /* @__PURE__ */ import_jsx_runtime.jsx(Globe, {
								className: "h-3.5 w-3.5 text-[var(--md-primary)]",
								"aria-hidden": "true"
							}) : sessionKind === "lan" ? /* @__PURE__ */ import_jsx_runtime.jsx(Wifi, {
								className: "h-3.5 w-3.5 text-[var(--md-primary)]",
								"aria-hidden": "true"
							}) : /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "h-2 w-2 rounded-full bg-[#10B981]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "truncate",
								children: sessionLabel
							})]
						}),
						canLockOwner && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => runAndClose(onLockOwner),
							className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#F59E0B]/15 px-3.5 py-1.5 text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Lock, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Kunci" : "Lock" })]
						}),
						authUsername && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => runAndClose(onLogout),
							className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#F43F5E]/15 px-3.5 py-1.5 text-xs font-semibold text-[#9F1239] dark:text-[#FB7185] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/75",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(LogOut, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Keluar" : "Logout" })]
						})
					]
				})
			]
		})
	});
}
// src/components/SplashGate.tsx
var SplashGate = ({ ready, onComplete }) => {
	const prefersReducedMotion = useReducedMotion();
	const [exiting, setExiting] = import_react.useState(false);
	import_react.useEffect(() => {
		if (!ready) return;
		if (prefersReducedMotion) {
			const quickTimer = window.setTimeout(() => setExiting(true), 120);
			return () => window.clearTimeout(quickTimer);
		}
		const minDisplayTimer = window.setTimeout(() => {
			setExiting(true);
		}, 1450);
		return () => window.clearTimeout(minDisplayTimer);
	}, [ready, prefersReducedMotion]);
	import_react.useEffect(() => {
		if (!exiting) return;
		const finishTimer = window.setTimeout(() => onComplete(), prefersReducedMotion ? 60 : 360);
		return () => window.clearTimeout(finishTimer);
	}, [
		exiting,
		onComplete,
		prefersReducedMotion
	]);
	return /* @__PURE__ */ import_jsx_runtime.jsx(AnimatePresence, { children: !exiting && /* @__PURE__ */ import_jsx_runtime.jsxs(motion.div, {
		initial: { opacity: 1 },
		exit: prefersReducedMotion ? { opacity: 0 } : {
			opacity: 0,
			scale: 1.03
		},
		transition: {
			duration: prefersReducedMotion ? .06 : .36,
			ease: [
				.16,
				1,
				.3,
				1
			]
		},
		className: "fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[var(--md-surface-dim)] px-6",
		role: "status",
		"aria-label": "Initializing CUYARA Core bridge",
		children: [
			!prefersReducedMotion && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx(motion.div, {
				"aria-hidden": "true",
				initial: {
					opacity: .55,
					scale: .5
				},
				animate: {
					opacity: 0,
					scale: 2.3
				},
				transition: {
					duration: 1.5,
					ease: [
						.16,
						1,
						.3,
						1
					],
					repeat: 1e400,
					repeatDelay: .25
				},
				className: "pointer-events-none absolute h-44 w-44 rounded-full border border-[var(--md-primary)]/45"
			}), /* @__PURE__ */ import_jsx_runtime.jsx(motion.div, {
				"aria-hidden": "true",
				initial: {
					opacity: .4,
					scale: .5
				},
				animate: {
					opacity: 0,
					scale: 1.85
				},
				transition: {
					duration: 1.5,
					delay: .35,
					ease: [
						.16,
						1,
						.3,
						1
					],
					repeat: 1e400,
					repeatDelay: .25
				},
				className: "pointer-events-none absolute h-44 w-44 rounded-full border border-[var(--md-primary)]/40"
			})] }),
			/* @__PURE__ */ import_jsx_runtime.jsx(motion.div, {
				"aria-hidden": "true",
				initial: prefersReducedMotion ? { opacity: .2 } : {
					opacity: .08,
					scale: .7
				},
				animate: prefersReducedMotion ? { opacity: .2 } : {
					opacity: [
						.14,
						.28,
						.18
					],
					scale: [
						.85,
						1.15,
						1.05
					]
				},
				transition: {
					duration: 1.4,
					ease: [
						.16,
						1,
						.3,
						1
					]
				},
				className: "pointer-events-none absolute h-96 w-96 rounded-full bg-[var(--md-primary-container)]/20 blur-3xl"
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs(motion.div, {
				initial: prefersReducedMotion ? { opacity: 1 } : {
					opacity: 0,
					scale: .78,
					y: 14
				},
				animate: {
					opacity: 1,
					scale: 1,
					y: 0
				},
				transition: {
					duration: prefersReducedMotion ? .05 : .55,
					ease: [
						.16,
						1,
						.3,
						1
					]
				},
				className: "relative flex flex-col items-center text-center",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx(motion.div, {
						initial: prefersReducedMotion ? void 0 : { rotate: -8 },
						animate: prefersReducedMotion ? void 0 : { rotate: 0 },
						transition: {
							duration: .6,
							ease: [
								.16,
								1,
								.3,
								1
							]
						},
						className: "relative rounded-2xl p-1",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(AppMark, {
							size: 96,
							glow: true,
							className: "rounded-2xl"
						})
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs(motion.h1, {
						initial: prefersReducedMotion ? { opacity: 1 } : {
							opacity: 0,
							y: 8
						},
						animate: {
							opacity: 1,
							y: 0
						},
						transition: {
							duration: .42,
							delay: prefersReducedMotion ? 0 : .22,
							ease: [
								.16,
								1,
								.3,
								1
							]
						},
						className: "mt-6 font-display text-3xl font-extrabold tracking-tight text-[var(--md-on-surface)] sm:text-4xl",
						children: ["CUYARA ", /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "text-[var(--md-primary)]",
							children: "Core"
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx(motion.p, {
						initial: prefersReducedMotion ? { opacity: 1 } : {
							opacity: 0,
							y: 6
						},
						animate: {
							opacity: 1,
							y: 0
						},
						transition: {
							duration: .42,
							delay: prefersReducedMotion ? 0 : .34,
							ease: [
								.16,
								1,
								.3,
								1
							]
						},
						className: "mt-1.5 text-xs font-medium tracking-wide text-[var(--md-on-surface-variant)]",
						children: "com.cuyara.core · @ITSME.CUYA"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs(motion.div, {
						initial: prefersReducedMotion ? { opacity: 1 } : { opacity: 0 },
						animate: { opacity: 1 },
						transition: { delay: prefersReducedMotion ? 0 : .4 },
						className: "mt-7 flex flex-col items-center gap-2.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "h-1.5 w-48 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.1]",
							children: /* @__PURE__ */ import_jsx_runtime.jsx(motion.div, {
								className: "h-full rounded-full bg-gradient-to-r from-[var(--md-primary)] to-[var(--md-tertiary)]",
								initial: { width: prefersReducedMotion ? "100%" : "0%" },
								animate: { width: "100%" },
								transition: {
									duration: prefersReducedMotion ? .05 : 1.1,
									delay: prefersReducedMotion ? 0 : .25,
									ease: [
										.16,
										1,
										.3,
										1
									]
								}
							})
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: "Memuat antarmuka CUYARA Core…"
						})]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("button", {
				type: "button",
				onClick: () => setExiting(true),
				className: "absolute bottom-6 right-6 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]/95 px-3.5 py-1.5 text-xs font-medium text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/60 hover:text-[var(--md-on-surface)]",
				children: "Lewati Intro"
			})
		]
	}, "autoreadstory-splash") });
};
// src/components/AuthGate.tsx
var AuthGate = ({ authStatus, ownerSecurity, lanTokenError, remoteTokenError, checking, backendOnline, reliabilitySnap, localRuntimeStatus, onRestartLocalRuntime, onRefreshStatus, onAuthenticated, onOwnerUnlocked }) => {
	const hasExistingAccount = Boolean(authStatus?.hasUsers);
	const hasLocalPin = Boolean(ownerSecurity?.configured || authStatus?.localOwnerConfigured);
	const lockFileUnreadable = Boolean(ownerSecurity?.lockFileUnreadable);
	const keystoreFailed = ownerSecurity?.storageMode === "KEYSTORE_FAILED" || ownerSecurity?.keystoreAvailable === false;
	const keystoreLocalFileWarning = !keystoreFailed && ownerSecurity?.storageMode === "LOCAL_KEY_FILE" && Boolean(ownerSecurity?.keystoreWarning);
	const hasAnyCredential = hasExistingAccount || hasLocalPin || lockFileUnreadable;
	const canSelfRegister = Boolean(authStatus?.authEnforced && authStatus.hasUsers && authStatus.allowSelfRegistration);
	const pendingRemoteCode = getPendingRemotePairingCode();
	const hasRemoteToken = Boolean(getRemoteToken());
	const isLanTokenGate = Boolean(lanTokenError);
	const isRemoteTokenGate = !isLanTokenGate && (Boolean(remoteTokenError) || Boolean(pendingRemoteCode && !hasRemoteToken) || isRemoteBrowserClient() && !hasRemoteToken && !ownerSecurity?.isRemoteClient);
	const isLanClient = Boolean(ownerSecurity?.isLanClient);
	const isRemoteClient = Boolean(ownerSecurity?.isRemoteClient);
	const [activeTab, setActiveTab] = import_react.useState(() => hasAnyCredential ? "login" : "register");
	const [loginMethod, setLoginMethod] = import_react.useState(() => isRemoteClient && hasLocalPin || !hasExistingAccount ? "pin" : "password");
	const [loginMethodTouched, setLoginMethodTouched] = import_react.useState(false);
	const [registerFlavor, setRegisterFlavor] = import_react.useState("account");
	const [forgotVerifyMethod, setForgotVerifyMethod] = import_react.useState("code");
	import_react.useEffect(() => {
		if (checking) return;
		if (hasAnyCredential && activeTab === "register" && !canSelfRegister) setActiveTab("login");
		else if (!hasAnyCredential && activeTab === "login") setActiveTab("register");
		if (!loginMethodTouched) {
			if (!hasExistingAccount && hasLocalPin) setLoginMethod("pin");
			else if (hasExistingAccount && !hasLocalPin) setLoginMethod("password");
			else if (ownerSecurity?.unlocked && authStatus?.authEnforced && !authStatus?.user && hasExistingAccount) setLoginMethod("password");
			else if (isRemoteClient && hasLocalPin && !ownerSecurity?.unlocked) setLoginMethod("pin");
		}
	}, [
		authStatus?.authEnforced,
		authStatus?.user,
		checking,
		hasAnyCredential,
		hasExistingAccount,
		hasLocalPin,
		canSelfRegister,
		isRemoteClient,
		loginMethodTouched,
		ownerSecurity?.unlocked
	]);
	const [username, setUsername] = import_react.useState("");
	const [displayName, setDisplayName] = import_react.useState("");
	const [password, setPassword] = import_react.useState("");
	const [confirmPassword, setConfirmPassword] = import_react.useState("");
	const [optionalPin, setOptionalPin] = import_react.useState("");
	const [confirmOptionalPin, setConfirmOptionalPin] = import_react.useState("");
	const [ownerName, setOwnerName] = import_react.useState(ownerSecurity?.displayName || "Owner CUYARA");
	const [pin, setPin] = import_react.useState("");
	const [confirmPin, setConfirmPin] = import_react.useState("");
	const [recoveryCodeInput, setRecoveryCodeInput] = import_react.useState("");
	const [verifyPinInput, setVerifyPinInput] = import_react.useState("");
	const [newRecoveryPassword, setNewRecoveryPassword] = import_react.useState("");
	const [confirmNewRecoveryPassword, setConfirmNewRecoveryPassword] = import_react.useState("");
	const [newRecoveryPin, setNewRecoveryPin] = import_react.useState("");
	const [confirmRecoveryPin, setConfirmRecoveryPin] = import_react.useState("");
	const [generatedCodes, setGeneratedCodes] = import_react.useState(null);
	const [pendingAuthAfterCodes, setPendingAuthAfterCodes] = import_react.useState(null);
	const [savedCodesConfirmed, setSavedCodesConfirmed] = import_react.useState(false);
	const [copiedCodes, setCopiedCodes] = import_react.useState(false);
	const [lanGateMode, setLanGateMode] = import_react.useState("token");
	const [manualLanToken, setManualLanToken] = import_react.useState("");
	const [lanPairingCode, setLanPairingCode] = import_react.useState("");
	const [lanDeviceLabel, setLanDeviceLabel] = import_react.useState("Perangkat LAN");
	const [remoteGateMode, setRemoteGateMode] = import_react.useState("pairing");
	const [remotePairingCode, setRemotePairingCode] = import_react.useState(() => pendingRemoteCode || "");
	const [remoteDeviceName, setRemoteDeviceName] = import_react.useState("Browser Remote");
	const [manualRemoteToken, setManualRemoteToken] = import_react.useState("");
	const [busy, setBusy] = import_react.useState(false);
	const [errorMsg, setErrorMsg] = import_react.useState(null);
	const [infoMsg, setInfoMsg] = import_react.useState(null);
	const switchTab = (next) => {
		setActiveTab(next);
		setErrorMsg(null);
		setInfoMsg(null);
	};
	const handleCopyRecoveryCodes = async () => {
		if (!generatedCodes) return;
		const text = [
			"CUYARA CORE — Kode Pemulihan Owner (Sekali Pakai)",
			"Simpan di tempat aman (offline). Jangan bagikan ke orang lain.",
			"",
			...generatedCodes.map((c, idx) => `${idx + 1}. ${c}`)
		].join("\n");
		try {
			await navigator.clipboard.writeText(text);
			setCopiedCodes(true);
			window.setTimeout(() => setCopiedCodes(false), 2500);
		} catch {
			setErrorMsg("Gagal menyalin otomatis. Catat 6 kode pemulihan secara manual.");
		}
	};
	const handlePasswordLogin = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setInfoMsg(null);
		setBusy(true);
		try {
			const res = await controlApiClient.loginAccount({
				username: username.trim(),
				password
			});
			setSessionToken(res.token);
			if (res.ownerToken) setOwnerToken(res.ownerToken);
			setPassword("");
			onAuthenticated(res.user, res.token, res.ownerToken);
		} catch (err) {
			const msg = err instanceof Error ? err.message : "Username atau kata sandi salah.";
			setErrorMsg(msg);
		} finally {
			setBusy(false);
		}
	};
	const handlePinLogin = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setInfoMsg(null);
		setBusy(true);
		try {
			const res = await controlApiClient.loginWithPin(pin);
			setOwnerToken(res.ownerToken);
			setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
			setPin("");
			if (res.user && res.token) {
				setSessionToken(res.token);
				onAuthenticated(res.user, res.token, res.ownerToken);
			} else onOwnerUnlocked();
		} catch (err) {
			const msg = err instanceof Error ? err.message : "PIN Owner lokal salah.";
			setErrorMsg(msg);
		} finally {
			setBusy(false);
		}
	};
	const handleRegisterSubmit = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setInfoMsg(null);
		if (!hasExistingAccount && registerFlavor === "pinOnly" && !hasLocalPin) {
			if (pin.trim().length < 6) {
				setErrorMsg("PIN / kata sandi Owner minimal 6 karakter.");
				return;
			}
			if (pin !== confirmPin) {
				setErrorMsg("Konfirmasi PIN / kata sandi tidak cocok.");
				return;
			}
			setBusy(true);
			try {
				const res = await controlApiClient.setupLocalOwner({
					displayName: ownerName.trim() || "Owner CUYARA",
					pin
				});
				setOwnerToken(res.ownerToken);
				setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
				setGeneratedCodes(res.recoveryCodes);
				setSavedCodesConfirmed(false);
				setPin("");
				setConfirmPin("");
			} catch (err) {
				setErrorMsg(err instanceof Error ? err.message : "Gagal membuat PIN Owner lokal.");
			} finally {
				setBusy(false);
			}
			return;
		}
		if (password.length < 8) {
			setErrorMsg("Kata sandi akun minimal 8 karakter.");
			return;
		}
		if (password !== confirmPassword) {
			setErrorMsg("Konfirmasi kata sandi tidak cocok.");
			return;
		}
		const trimmedOptionalPin = optionalPin.trim();
		if (!hasExistingAccount && !hasLocalPin && trimmedOptionalPin.length > 0) {
			if (trimmedOptionalPin.length < 6) {
				setErrorMsg("PIN Owner lokal minimal 6 karakter.");
				return;
			}
			if (trimmedOptionalPin !== confirmOptionalPin.trim()) {
				setErrorMsg("Konfirmasi PIN Owner lokal tidak cocok.");
				return;
			}
		}
		setBusy(true);
		try {
			if (!hasExistingAccount) {
				const res = await controlApiClient.bootstrapAdmin({
					username: username.trim(),
					displayName: displayName.trim() || "Owner CUYARA",
					password,
					pin: trimmedOptionalPin || void 0
				});
				setSessionToken(res.token);
				if (res.ownerToken) setOwnerToken(res.ownerToken);
				if (res.reauthToken) setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
				setPassword("");
				setConfirmPassword("");
				setOptionalPin("");
				setConfirmOptionalPin("");
				if (res.recoveryCodes && res.recoveryCodes.length > 0) {
					setPendingAuthAfterCodes({
						user: res.user,
						token: res.token,
						ownerToken: res.ownerToken
					});
					setGeneratedCodes(res.recoveryCodes);
					setSavedCodesConfirmed(false);
				} else onAuthenticated(res.user, res.token, res.ownerToken);
				return;
			}
			if (canSelfRegister) {
				const res = await controlApiClient.registerAccount({
					username: username.trim(),
					displayName: displayName.trim() || username.trim(),
					password
				});
				setSessionToken(res.token);
				setPassword("");
				setConfirmPassword("");
				onAuthenticated(res.user, res.token);
			}
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mendaftarkan akun.");
		} finally {
			setBusy(false);
		}
	};
	const handleForgotPasswordSubmit = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setInfoMsg(null);
		if (newRecoveryPassword.length < 8) {
			setErrorMsg("Kata sandi baru minimal 8 karakter.");
			return;
		}
		if (newRecoveryPassword !== confirmNewRecoveryPassword) {
			setErrorMsg("Konfirmasi kata sandi baru tidak cocok.");
			return;
		}
		const trimmedNewPin = newRecoveryPin.trim();
		if (forgotVerifyMethod === "code" && trimmedNewPin.length > 0) {
			if (trimmedNewPin.length < 6) {
				setErrorMsg("PIN baru minimal 6 karakter.");
				return;
			}
			if (trimmedNewPin !== confirmRecoveryPin.trim()) {
				setErrorMsg("Konfirmasi PIN baru tidak cocok.");
				return;
			}
		}
		setBusy(true);
		try {
			const res = await controlApiClient.recoverOwnerPassword({
				recoveryCode: forgotVerifyMethod === "code" ? recoveryCodeInput.trim() : void 0,
				currentPin: forgotVerifyMethod === "pin" ? verifyPinInput : void 0,
				newPassword: newRecoveryPassword,
				newPin: forgotVerifyMethod === "code" && trimmedNewPin ? trimmedNewPin : void 0
			});
			setSessionToken(res.token);
			if (res.ownerToken) setOwnerToken(res.ownerToken);
			if (res.reauthToken) setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
			setRecoveryCodeInput("");
			setVerifyPinInput("");
			setNewRecoveryPassword("");
			setConfirmNewRecoveryPassword("");
			setNewRecoveryPin("");
			setConfirmRecoveryPin("");
			setInfoMsg("Kata sandi akun Owner berhasil diperbarui.");
			onAuthenticated(res.user, res.token, res.ownerToken);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Gagal mereset kata sandi Owner.");
		} finally {
			setBusy(false);
		}
	};
	const handleRecoverPinSubmit = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setInfoMsg(null);
		if (newRecoveryPin.trim().length < 6) {
			setErrorMsg("PIN / kata sandi baru minimal 6 karakter.");
			return;
		}
		if (newRecoveryPin !== confirmRecoveryPin) {
			setErrorMsg("Konfirmasi PIN / kata sandi baru tidak cocok.");
			return;
		}
		setBusy(true);
		try {
			const res = await controlApiClient.recoverLocalOwnerPin({
				recoveryCode: recoveryCodeInput.trim(),
				newPin: newRecoveryPin
			});
			setOwnerToken(res.ownerToken);
			setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
			setRecoveryCodeInput("");
			setNewRecoveryPin("");
			setConfirmRecoveryPin("");
			setInfoMsg(res.usedMethod === "WHATSAPP_OWNER_OTP" ? "PIN Owner berhasil direset menggunakan OTP WhatsApp (#pinreset)." : `PIN Owner berhasil direset. Sisa kode pemulihan: ${res.remainingRecoveryCodes}.`);
			if (!hasExistingAccount) onOwnerUnlocked();
			else await onRefreshStatus();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Pemulihan PIN Owner gagal.");
		} finally {
			setBusy(false);
		}
	};
	const handleApplyLanToken = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		const cleaned = manualLanToken.trim();
		if (!cleaned) {
			setErrorMsg("Masukkan token dashboard dari balasan #DASBOR di WhatsApp.");
			return;
		}
		let extracted = cleaned;
		try {
			if (/^https?:\/\//i.test(cleaned)) {
				const dt = new URL(cleaned).searchParams.get("dt");
				if (dt) extracted = dt.trim();
			}
		} catch {}
		setDashboardToken(extracted);
		setManualLanToken("");
		await onRefreshStatus();
	};
	const handleClaimLanPairing = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		const cleanCode = lanPairingCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
		if (cleanCode.length !== 6) {
			setErrorMsg("Kode pairing LAN harus terdiri dari 6 karakter.");
			return;
		}
		setBusy(true);
		try {
			const res = await controlApiClient.claimLanPairing({
				pairingCode: cleanCode,
				deviceLabel: lanDeviceLabel.trim() || "Perangkat LAN"
			});
			setDashboardToken(res.token);
			setLanPairingCode("");
			await onRefreshStatus();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Kode pairing LAN tidak valid atau kedaluwarsa.");
		} finally {
			setBusy(false);
		}
	};
	const handleClaimRemotePairing = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setInfoMsg(null);
		const cleanCode = remotePairingCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
		if (cleanCode.length !== 8) {
			setErrorMsg("Kode pairing remote harus terdiri dari 8 karakter (contoh: ABCD-EFGH).");
			return;
		}
		setBusy(true);
		try {
			const res = await controlApiClient.claimRemotePairing({
				pairingCode: cleanCode,
				deviceName: remoteDeviceName.trim() || "Browser Remote"
			});
			setRemoteToken(res.token);
			clearPendingRemotePairingCode();
			setRemotePairingCode("");
			setInfoMsg(`Perangkat "${res.device.deviceName}" berhasil dipasangkan (${res.device.scope}).`);
			await onRefreshStatus();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Kode pairing remote tidak valid, sudah dipakai, atau kedaluwarsa.");
		} finally {
			setBusy(false);
		}
	};
	const handleApplyRemoteToken = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		const cleaned = manualRemoteToken.trim();
		if (!cleaned) {
			setErrorMsg("Masukkan token remote (cyr_...) atau tempel URL pairing.");
			return;
		}
		try {
			if (/^https?:\/\//i.test(cleaned)) {
				const u = new URL(cleaned);
				const rt = u.searchParams.get("rt");
				const rtPair = u.searchParams.get("rt_pair");
				if (rt) {
					setRemoteToken(rt.trim());
					clearPendingRemotePairingCode();
					setManualRemoteToken("");
					await onRefreshStatus();
					return;
				}
				if (rtPair) {
					setRemotePairingCode(rtPair.trim().toUpperCase());
					setRemoteGateMode("pairing");
					setManualRemoteToken("");
					setInfoMsg("Kode pairing diekstrak dari URL. Klik Verifikasi Kode Pairing.");
					return;
				}
			}
		} catch {}
		setRemoteToken(cleaned);
		clearPendingRemotePairingCode();
		setManualRemoteToken("");
		await onRefreshStatus();
	};
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: "min-h-screen bg-[var(--md-surface-dim)] text-[var(--md-on-surface)] flex items-center justify-center p-4 sm:p-8",
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "w-full max-w-4xl grid gap-6 lg:grid-cols-12",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("section", {
				className: "lg:col-span-7 rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 sm:p-8 shadow-2xl space-y-5",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(AppMark, {
								size: 34,
								pulseActive: backendOnline,
								pulseTone: backendOnline ? "success" : "warning"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h1", {
								className: "font-display text-xl font-extrabold tracking-tight",
								children: ["CUYARA ", /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[var(--md-primary)]",
									children: "Core"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-[var(--md-on-surface-variant)]",
								children: isRemoteTokenGate ? "Akses Remote Control Lintas Jaringan · Pairing & Verifikasi Perangkat" : isLanTokenGate ? "Akses Local Web Dashboard (#DASBOR) · Wi-Fi / LAN Privat" : generatedCodes ? "Simpan Kode Pemulihan Owner (Sekali Tampil)" : lockFileUnreadable ? "Kunci Enkripsi Perangkat Perlu Pemeriksaan" : hasAnyCredential ? "Masuk ke Akun Owner · Runtime Lokal Mandiri" : "Setup Awal Akun & Keamanan Owner Lokal"
							})] })]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => void onRefreshStatus(),
							title: "Periksa ulang status runtime lokal",
							className: "inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: `h-3.5 w-3.5 text-[var(--md-primary)] ${checking ? "animate-spin" : ""}` }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Segarkan" })]
						})]
					}),
					!backendOnline && !isLanTokenGate && (() => {
						const lcState = localRuntimeStatus?.state === "ERROR" || reliabilitySnap?.lifecycleState === "ERROR" ? "ERROR" : localRuntimeStatus?.state === "RESTARTING" || reliabilitySnap?.lifecycleState === "RESTARTING" ? "RESTARTING" : localRuntimeStatus?.state === "STARTING" || localRuntimeStatus?.state === "EXTRACTING" || reliabilitySnap?.lifecycleState === "STARTING" ? "STARTING" : "UNAVAILABLE";
						const isTransitional = lcState === "STARTING" || lcState === "RESTARTING";
						const diag = reliabilitySnap?.lastError;
						return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: `rounded-xl border p-4 text-xs space-y-2.5 ${lcState === "ERROR" || lcState === "UNAVAILABLE" ? "border-[#FB7185]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]" : "border-[#FBBF24]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]"}`,
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-2 font-semibold",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lcState === "ERROR" ? "Runtime Node.js Lokal Mengalami Error" : lcState === "RESTARTING" ? "Memulihkan Koneksi Runtime Node.js..." : lcState === "STARTING" ? "Menyiapkan Runtime Lokal di Perangkat..." : "Backend Node.js Lokal Belum Merespons" })]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "rounded border border-current/30 px-1.5 py-0.5 font-mono text-[11px] uppercase",
										children: localRuntimeStatus?.state || reliabilitySnap?.lifecycleState || lcState
									})]
								}),
								localRuntimeStatus?.lastError || diag?.message ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-lg border border-current/25 bg-[var(--md-surface-dim)]/70 px-3 py-2 space-y-1 font-mono text-[11px] text-[var(--md-on-surface)] break-words",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", { children: localRuntimeStatus?.lastError || diag?.message }), diag && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-[11px] text-[var(--md-on-surface-variant)]",
										children: [
											"[",
											diag.localTime,
											"] ",
											diag.category,
											diag.endpoint ? ` · ${diag.endpoint}` : "",
											diag.correlationId ? ` · id:${diag.correlationId}` : ""
										]
									})]
								}) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)] leading-relaxed",
									children: isTransitional ? "CUYARA Core berjalan mandiri langsung di HP Anda melalui 127.0.0.1 tanpa VPS. Layanan sedang disiapkan dan akan terhubung otomatis dalam beberapa detik." : "Pemeriksaan kesiapan backend belum menerima respons. Ketuk Coba Lagi atau Restart Runtime Lokal di bawah ini."
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2 pt-0.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => void onRefreshStatus(),
										disabled: checking,
										className: "inline-flex items-center gap-1.5 rounded-lg border border-current/45 bg-[var(--md-surface-dim)]/80 px-3 py-1.5 text-[11px] font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] disabled:opacity-50",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: `h-3 w-3 text-[var(--md-primary)] ${checking ? "animate-spin" : ""}` }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Coba Lagi" })]
									}), onRestartLocalRuntime && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: onRestartLocalRuntime,
										className: "inline-flex items-center gap-1.5 rounded-lg border border-current/45 bg-[var(--md-surface-dim)]/80 px-3 py-1.5 text-[11px] font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: "h-3 w-3 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Restart Runtime Lokal" })]
									})]
								})
							]
						});
					})(),
					checking ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "py-10 text-center text-xs text-[var(--md-on-surface-variant)]",
						children: "Memeriksa kesiapan backend lokal, akun, dan keamanan runtime..."
					}) : isLanTokenGate ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-4 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/10 p-4 space-y-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-semibold text-[#92400E] dark:text-[#FBBF24] flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Wifi, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Token Local Web Dashboard Diperlukan / Kedaluwarsa" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)] leading-relaxed",
									children: lanTokenError || "Buka tautan lengkap yang dikirim bot saat Owner mengetik #DASBOR di WhatsApp, tempel token akses, atau klaim kode pairing 6 karakter dari HP host."
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-1.5 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => {
										setLanGateMode("token");
										setErrorMsg(null);
									},
									className: `rounded-lg py-2 font-semibold transition-colors ${lanGateMode === "token" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: "Token / URL #DASBOR"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => {
										setLanGateMode("pairing");
										setErrorMsg(null);
									},
									className: `rounded-lg py-2 font-semibold transition-colors ${lanGateMode === "pairing" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: "Kode Pairing 6 Karakter"
								})]
							}),
							errorMsg && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#9F1239] dark:text-[#FB7185]",
								children: errorMsg
							}),
							lanGateMode === "token" ? /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => void handleApplyLanToken(e),
								className: "space-y-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "block text-[var(--md-on-surface-variant)] mb-1",
									children: ["Token atau URL ", /* @__PURE__ */ import_jsx_runtime.jsx("code", {
										className: "font-mono text-[var(--md-primary)]",
										children: "#DASBOR"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "password",
									value: manualLanToken,
									onChange: (e) => setManualLanToken(e.target.value),
									placeholder: "cyd_... atau tempel URL http://192.168.x.x:port/?dt=...",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
								})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "submit",
									disabled: busy,
									className: "w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "h-4 w-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Masuk ke Dashboard LAN" })]
								})]
							}) : /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => void handleClaimLanPairing(e),
								className: "space-y-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-[var(--md-on-surface-variant)] mb-1",
										children: "Kode Pairing LAN (6 Karakter)"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: lanPairingCode,
										onChange: (e) => setLanPairingCode(e.target.value.toUpperCase()),
										placeholder: "Misal: A7K9M2",
										maxLength: 8,
										className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm font-mono tracking-widest uppercase text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
									})] }),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-[var(--md-on-surface-variant)] mb-1",
										children: "Label Perangkat (Opsional)"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: lanDeviceLabel,
										onChange: (e) => setLanDeviceLabel(e.target.value),
										placeholder: "Laptop / Tablet Kasir",
										maxLength: 60,
										className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
									})] }),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "submit",
										disabled: busy,
										className: "w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Wifi, { className: "h-4 w-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: busy ? "Memverifikasi Kode..." : "Klaim Kode & Masuk Dashboard LAN" })]
									})
								]
							})
						]
					}) : isRemoteTokenGate ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-4 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 p-4 space-y-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-semibold text-[var(--md-primary)] flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Globe, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Verifikasi Perangkat Remote Internet Diperlukan" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)] leading-relaxed",
									children: remoteTokenError || "Pindai QR atau masukkan Kode Pairing 8 karakter yang dibuat dari HP server CUYARA Core untuk mengakses dashboard dari jaringan berbeda."
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-1.5 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => {
										setRemoteGateMode("pairing");
										setErrorMsg(null);
									},
									className: `rounded-lg py-2 font-semibold transition-colors ${remoteGateMode === "pairing" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: "Kode Pairing (8 Karakter)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => {
										setRemoteGateMode("token");
										setErrorMsg(null);
									},
									className: `rounded-lg py-2 font-semibold transition-colors ${remoteGateMode === "token" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
									children: "Token Manual (cyr_...)"
								})]
							}),
							errorMsg && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#9F1239] dark:text-[#FB7185]",
								children: errorMsg
							}),
							infoMsg && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3 py-2 text-xs text-[var(--md-primary)]",
								children: infoMsg
							}),
							remoteGateMode === "pairing" ? /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => void handleClaimRemotePairing(e),
								className: "space-y-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-[var(--md-on-surface-variant)] mb-1",
										children: "Kode Pairing Remote (8 Karakter)"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: remotePairingCode,
										onChange: (e) => setRemotePairingCode(e.target.value.toUpperCase()),
										placeholder: "ABCD-EFGH",
										maxLength: 12,
										className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm font-mono tracking-widest uppercase text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
									})] }),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										className: "block text-[var(--md-on-surface-variant)] mb-1",
										children: "Identitas Perangkat Ini"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: remoteDeviceName,
										onChange: (e) => setRemoteDeviceName(e.target.value),
										placeholder: "Misal: HP B Seluler / Laptop Kerja",
										maxLength: 60,
										className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
									})] }),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "submit",
										disabled: busy || !backendOnline,
										className: "w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Globe, { className: "h-4 w-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: busy ? "Memverifikasi Pairing..." : "Verifikasi & Hubungkan Remote" })]
									})
								]
							}) : /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: (e) => void handleApplyRemoteToken(e),
								className: "space-y-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "block text-[var(--md-on-surface-variant)] mb-1",
									children: [
										"Token Perangkat Remote (",
										/* @__PURE__ */ import_jsx_runtime.jsx("code", {
											className: "font-mono text-[var(--md-primary)]",
											children: "cyr_..."
										}),
										")"
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "password",
									value: manualRemoteToken,
									onChange: (e) => setManualRemoteToken(e.target.value),
									placeholder: "cyr_... atau tempel URL pairing",
									className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
								})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "submit",
									disabled: busy,
									className: "w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "h-4 w-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Masuk dengan Token Remote" })]
								})]
							})
						]
					}) : generatedCodes ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-4 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 p-4 space-y-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-semibold text-[var(--md-primary)] flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "PIN Owner Lokal & Kode Pemulihan Siap" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)] leading-relaxed",
									children: "Simpan 6 kode pemulihan sekali pakai di bawah ini di tempat aman (offline). Kode ini digunakan untuk pemulihan PIN Owner dan reset kata sandi akun lokal jika Anda lupa."
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "grid grid-cols-2 gap-2 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 font-mono text-sm text-[var(--md-on-surface)]",
								children: generatedCodes.map((code) => /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-center tracking-wider",
									children: code
								}, code))
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => void handleCopyRecoveryCodes(),
								className: "w-full inline-flex items-center justify-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Copy, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: copiedCodes ? "Tersalin ke Clipboard!" : "Salin Semua Kode Pemulihan" })]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "flex items-start gap-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 cursor-pointer",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: savedCodesConfirmed,
									onChange: (e) => setSavedCodesConfirmed(e.target.checked),
									className: "mt-0.5 accent-[var(--md-primary)]"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "text-[var(--md-on-surface-variant)]",
									children: [
										"Saya sudah mencatat / menyimpan kode pemulihan ini dengan aman dan paham bahwa saya juga bisa mengetik ",
										/* @__PURE__ */ import_jsx_runtime.jsx("code", {
											className: "font-mono text-[var(--md-primary)]",
											children: "#pinreset"
										}),
										" dari WhatsApp Owner di HP host."
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								disabled: !savedCodesConfirmed,
								onClick: () => {
									const pending = pendingAuthAfterCodes;
									setGeneratedCodes(null);
									setPendingAuthAfterCodes(null);
									if (pending) onAuthenticated(pending.user, pending.token, pending.ownerToken);
									else onOwnerUnlocked();
								},
								className: "w-full rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45",
								children: "Lanjut ke CUYARA Core"
							})
						]
					}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-4",
						children: [
							keystoreFailed && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-[#F43F5E]/55 bg-[#F43F5E]/12 p-3.5 text-xs space-y-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-semibold text-[#9F1239] dark:text-[#FB7185] flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["Android Keystore Tidak Tersedia / Gagal", ownerSecurity?.keystoreErrorCode && ownerSecurity.keystoreErrorCode !== "NONE" ? ` (${ownerSecurity.keystoreErrorCode})` : ""] })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)] leading-relaxed",
									children: ownerSecurity?.keystoreWarning || "Master key hardware Keystore tidak dapat dibuka. Operasi sensitif dan penyimpanan rahasia diblokir secara aman tanpa fallback plaintext."
								})]
							}),
							keystoreLocalFileWarning && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/10 p-3 text-xs space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-semibold text-[#92400E] dark:text-[#FBBF24] flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Mode Kunci File Lokal (Non-Keystore)" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)] leading-relaxed",
									children: ownerSecurity?.keystoreWarning
								})]
							}),
							isLanClient && hasLocalPin && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-[var(--md-primary)]/35 bg-[var(--md-primary)]/10 p-3 text-xs space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-semibold text-[var(--md-primary)] flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Lock, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Verifikasi PIN Owner Diperlukan untuk Sesi LAN (#DASBOR)" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)] leading-relaxed",
									children: "Token LAN telah tervalidasi, tetapi akses dashboard tetap memerlukan verifikasi PIN Owner lokal."
								})]
							}),
							isRemoteClient && hasLocalPin && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 p-3 text-xs space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-semibold text-[var(--md-primary)] flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Globe, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Verifikasi PIN Owner Diperlukan untuk Sesi Remote Internet" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "text-[var(--md-on-surface-variant)] leading-relaxed",
									children: [
										"Perangkat remote ",
										/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
											className: "text-[var(--md-on-surface)]",
											children: ownerSecurity?.remoteDeviceName || "Terpercaya"
										}),
										" terhubung (",
										ownerSecurity?.remoteScope || "OPERATOR",
										"). Masukkan PIN Owner untuk membuka kontrol dashboard."
									]
								})]
							}),
							ownerSecurity?.unlocked && authStatus?.authEnforced && !authStatus?.user && hasExistingAccount && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/10 p-3 text-xs space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[#92400E] dark:text-[#FBBF24]",
									children: "PIN Owner Terverifikasi — Sesi Akun Diperlukan"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "text-[var(--md-on-surface-variant)] leading-relaxed",
									children: [
										"Cookie sesi akun tidak terbaca pada permintaan berikutnya (periksa apakah proxy mengizinkan cookie HttpOnly), atau silakan masuk menggunakan",
										" ",
										/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Username & Sandi" }),
										" akun Owner."
									]
								})]
							}),
							lockFileUnreadable && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-[#F43F5E]/45 bg-[#F43F5E]/10 p-3.5 text-xs space-y-1.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-semibold text-[#9F1239] dark:text-[#FB7185] flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, { className: "h-4 w-4 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "File PIN Terenkripsi Tidak Dapat Dibuka (Data Tetap Disimpan)" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)] leading-relaxed",
									children: ownerSecurity?.lockFileError || "Kunci dekripsi PIN Owner gagal dibaca. CUYARA Core TIDAK menghapus akun atau sesi WhatsApp Anda."
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-[11px]",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => switchTab("login"),
										className: `inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold transition-colors ${activeTab === "login" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(LogIn, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Masuk" })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => switchTab("register"),
										className: `inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold transition-colors ${activeTab === "register" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(UserPlus, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Daftar Akun" })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => switchTab("forgot"),
										className: `inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold transition-colors ${activeTab === "forgot" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleQuestionMark, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Lupa Password" })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => switchTab("recovery"),
										className: `inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold transition-colors ${activeTab === "recovery" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(LifeBuoy, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Pemulihan Akun" })]
									})
								]
							}),
							errorMsg && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#9F1239] dark:text-[#FB7185]",
								children: errorMsg
							}),
							infoMsg && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3 py-2 text-xs text-[var(--md-primary)]",
								children: infoMsg
							}),
							activeTab === "login" && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "space-y-4 text-xs",
								children: !hasExistingAccount && !hasLocalPin ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-4 space-y-2.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-semibold text-[#92400E] dark:text-[#FBBF24]",
											children: "Belum Ada Akun atau PIN Owner"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[var(--md-on-surface-variant)] leading-relaxed",
											children: [
												"Perangkat ini belum memiliki akun Owner atau PIN lokal. Silakan buat akun Owner terlebih dahulu lewat menu ",
												/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Daftar Akun" }),
												"."
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => switchTab("register"),
											className: "inline-flex items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(UserPlus, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Buka Daftar Akun Baru" })]
										})
									]
								}) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
									hasExistingAccount && hasLocalPin && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-xs",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => {
												setLoginMethodTouched(true);
												setLoginMethod("password");
												setErrorMsg(null);
											},
											className: `rounded-md px-3 py-1.5 font-semibold ${loginMethod === "password" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
											children: "Username & Sandi"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => {
												setLoginMethodTouched(true);
												setLoginMethod("pin");
												setErrorMsg(null);
											},
											className: `rounded-md px-3 py-1.5 font-semibold ${loginMethod === "pin" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
											children: "PIN Owner Lokal"
										})]
									}),
									hasExistingAccount && (loginMethod === "password" || !hasLocalPin) ? /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
										onSubmit: (e) => void handlePasswordLogin(e),
										className: "space-y-3.5",
										children: [
											authStatus?.primaryOwnerDisplayName && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 flex items-center justify-between",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[11px] text-[var(--md-on-surface-variant)]",
													children: "Akun Terdaftar"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "font-semibold text-sm text-[var(--md-on-surface)]",
													children: authStatus.primaryOwnerDisplayName
												})] }), /* @__PURE__ */ import_jsx_runtime.jsx(Lock, { className: "h-4 w-4 text-[var(--md-primary)]" })]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-[var(--md-on-surface-variant)] mb-1",
												children: "Username"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												required: true,
												autoComplete: "username",
												value: username,
												onChange: (e) => setUsername(e.target.value),
												placeholder: "username akun owner",
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
											})] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-[var(--md-on-surface-variant)] mb-1",
												children: "Kata Sandi"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "password",
												required: true,
												autoComplete: "current-password",
												value: password,
												onChange: (e) => setPassword(e.target.value),
												placeholder: "Masukkan kata sandi akun",
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
											})] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "submit",
												disabled: busy || !backendOnline,
												className: "w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 transition-all",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "h-4 w-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: busy ? "Memverifikasi..." : "Masuk ke Akun Owner" })]
											})
										]
									}) : /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
										onSubmit: (e) => void handlePinLogin(e),
										className: "space-y-3.5",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 flex items-center justify-between",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "text-[11px] text-[var(--md-on-surface-variant)]",
													children: "Owner Lokal Terdaftar"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "font-semibold text-sm text-[var(--md-on-surface)]",
													children: ownerSecurity?.displayName || authStatus?.primaryOwnerDisplayName || "Owner CUYARA"
												})] }), /* @__PURE__ */ import_jsx_runtime.jsx(Lock, { className: "h-5 w-5 text-[var(--md-primary)]" })]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-[var(--md-on-surface-variant)] mb-1",
												children: "PIN / Kata Sandi Owner Lokal"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "password",
												required: true,
												autoFocus: true,
												autoComplete: "current-password",
												value: pin,
												onChange: (e) => setPin(e.target.value),
												placeholder: "Masukkan PIN Owner lokal Anda",
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
											})] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "submit",
												disabled: busy || !backendOnline,
												className: "w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "h-4 w-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: busy ? "Memverifikasi PIN..." : "Masuk dengan PIN Owner" })]
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--md-on-surface-variant)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => switchTab("forgot"),
											className: "text-[var(--md-primary)] hover:underline",
											children: "Lupa password?"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => switchTab("recovery"),
											className: "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:underline",
											children: "Pemulihan akun & #pinreset"
										})]
									})
								] })
							}),
							activeTab === "register" && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "space-y-4 text-xs",
								children: hasExistingAccount && !canSelfRegister ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: [
												"Akun Owner Sudah Terdaftar (",
												authStatus?.primaryOwnerDisplayName || "Owner",
												")"
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[var(--md-on-surface-variant)] leading-relaxed",
											children: "Pendaftaran akun baru otomatis ditutup karena akun Owner sudah ada di perangkat ini dan pendaftaran publik dinonaktifkan. CUYARA Core menjaga akun dan sesi WhatsApp Anda agar tidak tertimpa saat restart."
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => switchTab("login"),
												className: "rounded-lg bg-[var(--md-primary-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110",
												children: "Masuk ke Akun Owner"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => switchTab("forgot"),
												className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 font-semibold text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
												children: "Lupa Password"
											})]
										})
									]
								}) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [!hasExistingAccount && !hasLocalPin && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-xs",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => {
											setRegisterFlavor("account");
											setErrorMsg(null);
										},
										className: `rounded-md px-3 py-1.5 font-semibold ${registerFlavor === "account" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
										children: "Akun Owner + PIN"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => {
											setRegisterFlavor("pinOnly");
											setErrorMsg(null);
										},
										className: `rounded-md px-3 py-1.5 font-semibold ${registerFlavor === "pinOnly" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
										children: "PIN Owner Lokal Saja"
									})]
								}), !hasExistingAccount && registerFlavor === "pinOnly" && !hasLocalPin ? /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
									onSubmit: (e) => void handleRegisterSubmit(e),
									className: "space-y-3.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-xl border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 p-3.5 space-y-1",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "font-semibold text-[var(--md-on-surface)] flex items-center gap-1.5",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Buat PIN Owner Lokal (Tanpa Akun Username)" })]
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "text-[var(--md-on-surface-variant)] leading-relaxed",
												children: [
													"PIN disimpan terenkripsi di perangkat ini",
													" ",
													ownerSecurity?.keystoreBacked ? "(dilindungi Android Keystore)" : "(AES-256-GCM lokal)",
													"."
												]
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[var(--md-on-surface-variant)] mb-1",
											children: "Nama Owner"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: ownerName,
											onChange: (e) => setOwnerName(e.target.value),
											placeholder: "Owner CUYARA",
											maxLength: 48,
											className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[var(--md-on-surface-variant)] mb-1",
											children: "PIN / Kata Sandi Lokal (min. 6 karakter)"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "password",
											required: true,
											minLength: 6,
											maxLength: 64,
											autoComplete: "new-password",
											value: pin,
											onChange: (e) => setPin(e.target.value),
											placeholder: "Minimal 6 digit/karakter",
											className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[var(--md-on-surface-variant)] mb-1",
											children: "Konfirmasi PIN / Kata Sandi"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "password",
											required: true,
											minLength: 6,
											maxLength: 64,
											autoComplete: "new-password",
											value: confirmPin,
											onChange: (e) => setConfirmPin(e.target.value),
											placeholder: "Ulangi PIN / kata sandi",
											className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "submit",
											disabled: busy || !backendOnline,
											className: "w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "h-4 w-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: busy ? "Menyimpan Enkripsi..." : "Simpan PIN Owner & Buat Kode Pemulihan" })]
										})
									]
								}) : /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
									onSubmit: (e) => void handleRegisterSubmit(e),
									className: "space-y-3.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-xl border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 p-3.5 space-y-1",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "font-semibold text-[var(--md-on-surface)] flex items-center gap-1.5",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(UserPlus, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: !hasExistingAccount ? "Buat Akun Owner Utama" : "Daftar Akun Pengguna Baru" })]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[var(--md-on-surface-variant)] leading-relaxed",
												children: !hasExistingAccount ? "Setelah akun dibuat, aplikasi akan selalu meminta login dan tidak akan memaksa daftar ulang saat restart." : "Akun baru akan masuk sebagai user standar."
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[var(--md-on-surface-variant)] mb-1",
											children: "Username"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											required: true,
											autoComplete: "username",
											value: username,
											onChange: (e) => setUsername(e.target.value),
											placeholder: !hasExistingAccount ? "owner.cuya" : "username baru",
											className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[var(--md-on-surface-variant)] mb-1",
											children: "Nama Tampilan"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: displayName,
											onChange: (e) => setDisplayName(e.target.value),
											placeholder: "Owner CUYARA",
											className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[var(--md-on-surface-variant)] mb-1",
											children: "Kata Sandi Akun (min. 8 karakter)"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "password",
											required: true,
											minLength: 8,
											autoComplete: "new-password",
											value: password,
											onChange: (e) => setPassword(e.target.value),
											placeholder: "Minimal 8 karakter",
											className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[var(--md-on-surface-variant)] mb-1",
											children: "Ulangi Kata Sandi"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "password",
											required: true,
											minLength: 8,
											autoComplete: "new-password",
											value: confirmPassword,
											onChange: (e) => setConfirmPassword(e.target.value),
											placeholder: "Ulangi kata sandi",
											className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
										})] }),
										!hasExistingAccount && !hasLocalPin && !isLanClient && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 space-y-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "font-semibold text-[var(--md-on-surface)]",
												children: "PIN Owner Lokal (Opsional, Disarankan untuk Login Cepat & Pemulihan)"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "grid sm:grid-cols-2 gap-2.5",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-[var(--md-on-surface-variant)] mb-1",
													children: "PIN Lokal (min. 6 karakter)"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "password",
													minLength: 6,
													maxLength: 64,
													autoComplete: "new-password",
													value: optionalPin,
													onChange: (e) => setOptionalPin(e.target.value),
													placeholder: "Opsional (mis. 6 digit)",
													className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
												})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
													className: "block text-[var(--md-on-surface-variant)] mb-1",
													children: "Ulangi PIN"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "password",
													minLength: 6,
													maxLength: 64,
													autoComplete: "new-password",
													value: confirmOptionalPin,
													onChange: (e) => setConfirmOptionalPin(e.target.value),
													placeholder: "Ulangi PIN jika diisi",
													className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
												})] })]
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "submit",
											disabled: busy || !backendOnline,
											className: "w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 transition-all",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "h-4 w-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: busy ? "Menyimpan Akun..." : !hasExistingAccount ? "Buat Akun Owner & Masuk" : "Daftar & Masuk" })]
										})
									]
								})] })
							}),
							activeTab === "forgot" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-4 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3.5 text-[var(--md-on-surface-variant)] leading-relaxed space-y-1",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "font-semibold text-[#92400E] dark:text-[#FBBF24]",
										children: "Reset Kata Sandi Offline / Lokal (Tanpa Email Server)"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
										"CUYARA Core berjalan mandiri 100% lokal di HP Anda tanpa server email eksternal. Reset kata sandi hanya dapat dilakukan dari HP host (",
										/* @__PURE__ */ import_jsx_runtime.jsx("code", {
											className: "font-mono text-[var(--md-on-surface)]",
											children: "127.0.0.1"
										}),
										") dengan bukti kepemilikan: ",
										/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Kode Pemulihan (CYR-XXXX-XXXX)" }),
										",",
										" ",
										/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "OTP WhatsApp (#pinreset)" }),
										", atau ",
										/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "PIN Owner Lokal" }),
										"."
									] })]
								}), !hasExistingAccount ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: "Belum Ada Akun Username / Password yang Terdaftar"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[var(--md-on-surface-variant)]",
											children: [
												"Jika Anda hanya memakai PIN Owner Lokal dan lupa PIN, gunakan tab",
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Pemulihan Akun" }),
												"."
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => switchTab(hasLocalPin ? "recovery" : "register"),
											className: "rounded-lg bg-[var(--md-primary-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110",
											children: hasLocalPin ? "Buka Pemulihan PIN Owner" : "Buat Akun Owner"
										})
									]
								}) : !hasLocalPin ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/10 p-4 space-y-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "font-semibold text-[#9F1239] dark:text-[#FB7185]",
										children: "Metode Pemulihan Lokal Belum Aktif"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[var(--md-on-surface-variant)] leading-relaxed",
										children: "Akun ini dibuat tanpa mengaktifkan PIN Owner Lokal & Kode Pemulihan. Karena tidak ada email reset pada runtime offline, sistem tidak mengizinkan reset kata sandi tanpa verifikasi kepemilikan. Silakan masuk dengan kata sandi saat ini lalu aktifkan PIN Owner Lokal di panel Keamanan."
									})]
								}) : isLanClient ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/10 p-4 text-[var(--md-on-surface-variant)]",
									children: [
										"Demi keamanan, reset kata sandi hanya dapat dijalankan langsung dari aplikasi CUYARA Core di HP host (",
										/* @__PURE__ */ import_jsx_runtime.jsx("code", {
											className: "font-mono text-[var(--md-on-surface)]",
											children: "127.0.0.1"
										}),
										"), bukan melalui browser LAN."
									]
								}) : /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
									onSubmit: (e) => void handleForgotPasswordSubmit(e),
									className: "space-y-3.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-xs",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => {
													setForgotVerifyMethod("code");
													setErrorMsg(null);
												},
												className: `rounded-md px-3 py-1.5 font-semibold ${forgotVerifyMethod === "code" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
												children: "Kode Pemulihan / #pinreset"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => {
													setForgotVerifyMethod("pin");
													setErrorMsg(null);
												},
												className: `rounded-md px-3 py-1.5 font-semibold ${forgotVerifyMethod === "pin" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)]"}`,
												children: "Verifikasi PIN Owner"
											})]
										}),
										forgotVerifyMethod === "code" ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[var(--md-on-surface-variant)] mb-1",
											children: "Kode Pemulihan (CYR-XXXX-XXXX) atau OTP #pinreset"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											required: true,
											value: recoveryCodeInput,
											onChange: (e) => setRecoveryCodeInput(e.target.value.toUpperCase()),
											placeholder: "CYR-XXXX-XXXX",
											className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
										})] }) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[var(--md-on-surface-variant)] mb-1",
											children: "PIN Owner Lokal Saat Ini"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "password",
											required: true,
											value: verifyPinInput,
											onChange: (e) => setVerifyPinInput(e.target.value),
											placeholder: "Masukkan PIN Owner lokal Anda",
											className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[var(--md-on-surface-variant)] mb-1",
											children: "Kata Sandi Baru (min. 8 karakter)"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "password",
											required: true,
											minLength: 8,
											autoComplete: "new-password",
											value: newRecoveryPassword,
											onChange: (e) => setNewRecoveryPassword(e.target.value),
											placeholder: "Masukkan kata sandi baru",
											className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
										})] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											className: "block text-[var(--md-on-surface-variant)] mb-1",
											children: "Konfirmasi Kata Sandi Baru"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "password",
											required: true,
											minLength: 8,
											autoComplete: "new-password",
											value: confirmNewRecoveryPassword,
											onChange: (e) => setConfirmNewRecoveryPassword(e.target.value),
											placeholder: "Ulangi kata sandi baru",
											className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
										})] }),
										forgotVerifyMethod === "code" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 space-y-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "Opsional: isi jika sekalian ingin mengganti PIN Owner Lokal"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "grid sm:grid-cols-2 gap-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "password",
													minLength: 6,
													maxLength: 64,
													value: newRecoveryPin,
													onChange: (e) => setNewRecoveryPin(e.target.value),
													placeholder: "PIN baru (opsional)",
													className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
													type: "password",
													minLength: 6,
													maxLength: 64,
													value: confirmRecoveryPin,
													onChange: (e) => setConfirmRecoveryPin(e.target.value),
													placeholder: "Ulangi PIN baru",
													className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
												})]
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "submit",
											disabled: busy || !backendOnline,
											className: "w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "h-4 w-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: busy ? "Memverifikasi & Mereset..." : "Reset Kata Sandi & Masuk" })]
										})
									]
								})]
							}),
							activeTab === "recovery" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-4 text-xs",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 space-y-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: "Status Keamanan Lokal"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "grid grid-cols-2 gap-2 text-[11px] text-[var(--md-on-surface-variant)]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
													"Akun Owner:",
													" ",
													/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
														className: "text-[var(--md-on-surface)]",
														children: hasExistingAccount ? "Terdaftar" : "Belum ada"
													})
												] }),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
													"PIN Lokal:",
													" ",
													/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
														className: "text-[var(--md-on-surface)]",
														children: hasLocalPin ? "Aktif" : "Belum aktif"
													})
												] }),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
													"Kode Pemulihan:",
													" ",
													/* @__PURE__ */ import_jsx_runtime.jsxs("strong", {
														className: "text-[var(--md-on-surface)]",
														children: [ownerSecurity?.remainingRecoveryCodes ?? 0, " tersisa"]
													})
												] }),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
													"Enkripsi:",
													" ",
													/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
														className: "text-[var(--md-on-surface)]",
														children: ownerSecurity?.keystoreBacked ? "Android Keystore" : "AES-256-GCM"
													})
												] })
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3.5 text-[var(--md-on-surface-variant)] leading-relaxed space-y-1.5",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "font-semibold text-[#92400E] dark:text-[#FBBF24]",
												children: "Cara Pemulihan Resmi (Offline / Host)"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
												"1. Masukkan salah satu ",
												/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
													className: "text-[var(--md-on-surface)]",
													children: "Kode Pemulihan"
												}),
												" ",
												"(",
												/* @__PURE__ */ import_jsx_runtime.jsx("code", {
													className: "font-mono text-[var(--md-primary)]",
													children: "CYR-XXXX-XXXX"
												}),
												"), atau"
											] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
												"2. Kirim perintah ",
												/* @__PURE__ */ import_jsx_runtime.jsx("code", {
													className: "font-mono text-[var(--md-primary)]",
													children: "#pinreset"
												}),
												" ",
												"dari nomor WhatsApp Owner (hanya Owner yang diizinkan) untuk mendapat OTP 5 menit.",
												" ",
												ownerSecurity?.whatsappRecoveryPending && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[var(--md-primary)] font-semibold",
													children: "OTP WhatsApp aktif terdeteksi!"
												})
											] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", { children: [
												"Pemulihan hanya diterima dari HP host (",
												/* @__PURE__ */ import_jsx_runtime.jsx("code", {
													className: "font-mono text-[var(--md-on-surface)]",
													children: "127.0.0.1"
												}),
												") dan tidak pernah menghapus session WhatsApp maupun konfigurasi bot."
											] })
										]
									}),
									hasLocalPin ? /* @__PURE__ */ import_jsx_runtime.jsxs("form", {
										onSubmit: (e) => void handleRecoverPinSubmit(e),
										className: "space-y-3",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-[var(--md-on-surface-variant)] mb-1",
												children: "Kode Pemulihan / OTP #pinreset"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "text",
												required: true,
												value: recoveryCodeInput,
												onChange: (e) => setRecoveryCodeInput(e.target.value.toUpperCase()),
												placeholder: "CYR-XXXX-XXXX",
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
											})] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-[var(--md-on-surface-variant)] mb-1",
												children: "PIN Owner Baru (min. 6 karakter)"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "password",
												required: true,
												minLength: 6,
												maxLength: 64,
												value: newRecoveryPin,
												onChange: (e) => setNewRecoveryPin(e.target.value),
												placeholder: "Masukkan PIN baru",
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
											})] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
												className: "block text-[var(--md-on-surface-variant)] mb-1",
												children: "Ulangi PIN Owner Baru"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
												type: "password",
												required: true,
												minLength: 6,
												maxLength: 64,
												value: confirmRecoveryPin,
												onChange: (e) => setConfirmRecoveryPin(e.target.value),
												placeholder: "Ulangi PIN baru",
												className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
											})] }),
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "submit",
												disabled: busy || !backendOnline,
												className: "w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-3 text-sm font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "h-4 w-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: busy ? "Memulihkan PIN..." : "Reset PIN Owner" })]
											})
										]
									}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 text-[var(--md-on-surface-variant)]",
										children: [
											"PIN Owner Lokal belum diaktifkan pada perangkat ini. Jika Anda sudah punya akun username/password, masuk lewat tab ",
											/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Masuk" }),
											" lalu aktifkan PIN Owner di menu Keamanan agar kode pemulihan &",
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsx("code", {
												className: "font-mono text-[var(--md-primary)]",
												children: "#pinreset"
											}),
											" tersedia."
										]
									}),
									hasExistingAccount && hasLocalPin && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => switchTab("forgot"),
										className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-semibold text-[var(--md-primary)] hover:border-[var(--md-primary)]",
										children: "Butuh reset kata sandi akun? Buka Lupa Password →"
									})
								]
							})
						]
					})
				]
			}), /* @__PURE__ */ import_jsx_runtime.jsxs("aside", {
				className: "lg:col-span-5 rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]/90 p-6 space-y-4 text-xs",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h2", {
					className: "font-display text-base font-bold text-[var(--md-on-surface)] flex items-center gap-2",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(Smartphone, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Runtime Lokal Mandiri" })]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("ol", {
					className: "space-y-3 text-[var(--md-on-surface-variant)]",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("li", {
							className: "flex gap-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 text-[var(--md-primary)] shrink-0 mt-0.5" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
									className: "text-[var(--md-on-surface)]",
									children: "1. Tanpa VPS & Server Eksternal:"
								}),
								" Setiap HP menjalankan Node.js & Baileys secara lokal lewat",
								" ",
								/* @__PURE__ */ import_jsx_runtime.jsx("code", {
									className: "font-mono text-[var(--md-on-surface)]",
									children: "127.0.0.1"
								}),
								" dengan token internal runtime."
							] })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("li", {
							className: "flex gap-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 text-[var(--md-primary)] shrink-0 mt-0.5" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
									className: "text-[var(--md-on-surface)]",
									children: "2. Persistensi Akun & PIN:"
								}),
								" Akun Owner dan PIN lokal disimpan persisten. Restart aplikasi akan selalu mengarahkan ke halaman",
								" ",
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Masuk" }),
								", bukan pendaftaran ulang."
							] })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("li", {
							className: "flex gap-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 text-[var(--md-primary)] shrink-0 mt-0.5" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
									className: "text-[var(--md-on-surface)]",
									children: "3. Local Web Dashboard (#DASBOR):"
								}),
								" Ketik",
								" ",
								/* @__PURE__ */ import_jsx_runtime.jsx("code", {
									className: "font-mono text-[var(--md-primary)]",
									children: "#DASBOR"
								}),
								" di WhatsApp Owner untuk membuka dashboard di Wi-Fi yang sama dengan token bertempo."
							] })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("li", {
							className: "flex gap-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-4 w-4 text-[var(--md-primary)] shrink-0 mt-0.5" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
									className: "text-[var(--md-on-surface)]",
									children: "4. Pemulihan Aman (Offline):"
								}),
								" Simpan 6 kode pemulihan atau ketik ",
								/* @__PURE__ */ import_jsx_runtime.jsx("code", {
									className: "font-mono text-[var(--md-primary)]",
									children: "#pinreset"
								}),
								" ",
								"dari WhatsApp Owner (hanya berlaku di HP host)."
							] })]
						})
					]
				})]
			})]
		})
	});
};
// src/components/AdminUsersModal.tsx
var AdminUsersModal = ({ open, onClose }) => {
	const [users, setUsers] = import_react.useState([]);
	const [policy, setPolicy] = import_react.useState(null);
	const [loading, setLoading] = import_react.useState(false);
	const [busy, setBusy] = import_react.useState(false);
	const [msg, setMsg] = import_react.useState(null);
	const [err, setErr] = import_react.useState(null);
	const [newUsername, setNewUsername] = import_react.useState("");
	const [newDisplayName, setNewDisplayName] = import_react.useState("");
	const [newPassword, setNewPassword] = import_react.useState("");
	const [newMaxBots, setNewMaxBots] = import_react.useState(5);
	const [resetTargetId, setResetTargetId] = import_react.useState(null);
	const [resetPasswordInput, setResetPasswordInput] = import_react.useState("");
	const loadData = import_react.useCallback(async () => {
		setLoading(true);
		setErr(null);
		try {
			const res = await controlApiClient.listUsers();
			setUsers(res.users);
			setPolicy(res.policy);
		} catch (e) {
			setErr(e instanceof Error ? e.message : "Gagal memuat daftar pengguna.");
		} finally {
			setLoading(false);
		}
	}, []);
	import_react.useEffect(() => {
		if (open) loadData();
	}, [open, loadData]);
	if (!open) return null;
	const handleCreateUser = async (e) => {
		e.preventDefault();
		setBusy(true);
		setErr(null);
		setMsg(null);
		try {
			const created = await controlApiClient.createUser({
				username: newUsername,
				displayName: newDisplayName || newUsername,
				password: newPassword,
				role: "USER",
				maxBots: newMaxBots
			});
			setUsers((prev) => [...prev, created]);
			setNewUsername("");
			setNewDisplayName("");
			setNewPassword("");
			setMsg(`Akun "${created.username}" berhasil dibuat (maks. ${created.maxBots} bot).`);
		} catch (e) {
			setErr(e instanceof Error ? e.message : "Gagal membuat akun pengguna.");
		} finally {
			setBusy(false);
		}
	};
	const handleToggleDisabled = async (u) => {
		setBusy(true);
		setErr(null);
		setMsg(null);
		try {
			const updated = await controlApiClient.updateUser(u.id, { disabled: !u.disabled });
			setUsers((prev) => prev.map((x) => x.id === u.id ? updated : x));
			setMsg(updated.disabled ? `Akun ${updated.username} dinonaktifkan.` : `Akun ${updated.username} diaktifkan kembali.`);
		} catch (e) {
			setErr(e instanceof Error ? e.message : "Gagal memperbarui status akun.");
		} finally {
			setBusy(false);
		}
	};
	const handleResetPassword = async (userId) => {
		setBusy(true);
		setErr(null);
		setMsg(null);
		try {
			await controlApiClient.updateUser(userId, { newPassword: resetPasswordInput });
			setResetTargetId(null);
			setResetPasswordInput("");
			setMsg("Kata sandi akun diperbarui dan token sesi lama dicabut.");
		} catch (e) {
			setErr(e instanceof Error ? e.message : "Gagal mereset kata sandi.");
		} finally {
			setBusy(false);
		}
	};
	const handleToggleSelfReg = async () => {
		if (!policy) return;
		setBusy(true);
		setErr(null);
		try {
			const next = await controlApiClient.updateAuthPolicy({ allowSelfRegistration: !policy.allowSelfRegistration });
			setPolicy(next);
			setMsg(next.allowSelfRegistration ? "Pendaftaran mandiri dibuka (siapa saja yang punya URL bisa daftar)." : "Mode undangan aktif (hanya Admin yang dapat menambah akun).");
		} catch (e) {
			setErr(e instanceof Error ? e.message : "Gagal mengubah kebijakan pendaftaran.");
		} finally {
			setBusy(false);
		}
	};
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: "fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/45 dark:bg-black/65 backdrop-blur-[6px] p-3 sm:p-4 overflow-y-auto overscroll-contain",
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "w-full max-w-3xl max-h-[92dvh] overflow-y-auto overscroll-contain rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-6 shadow-2xl space-y-5 my-2 sm:my-auto",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Users, { className: "h-5 w-5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "font-display text-lg font-bold text-[var(--md-on-surface)]",
							children: "Kelola Akun Pengguna & Kuota Bot"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: "Tambahkan teman agar mereka memakai workspace & sesi WhatsApp terisolasi."
						})] })]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: onClose,
						"aria-label": "Tutup panel pengguna",
						className: "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "h-4 w-4" })
					})]
				}),
				msg && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "rounded-lg border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-3 py-2 text-xs text-[var(--md-primary)]",
					children: msg
				}),
				err && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#9F1239] dark:text-[#FB7185]",
					children: err
				}),
				policy && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 text-xs",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-0.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "font-semibold text-[var(--md-on-surface)]",
							children: "Kebijakan Pendaftaran Akun"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-[var(--md-on-surface-variant)]",
							children: policy.allowSelfRegistration ? "Terbuka: Pengunjung bisa membuat akun USER baru dari halaman login." : "Mode Undangan (Direkomendasikan): Hanya Admin yang bisa membuat akun baru."
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						disabled: busy,
						onClick: () => void handleToggleSelfReg(),
						className: `rounded-lg border px-3 py-1.5 font-semibold ${policy.allowSelfRegistration ? "border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]" : "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]"}`,
						children: policy.allowSelfRegistration ? "Tutup Pendaftaran Mandiri" : "Izinkan Daftar Mandiri"
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
					onSubmit: (e) => void handleCreateUser(e),
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3 text-xs",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "font-semibold text-[var(--md-on-surface)] flex items-center gap-1.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(UserPlus, { className: "h-4 w-4 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Buat Akun Teman Baru" })]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid gap-2.5 sm:grid-cols-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								required: true,
								value: newUsername,
								onChange: (e) => setNewUsername(e.target.value),
								placeholder: "username (huruf kecil)",
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								value: newDisplayName,
								onChange: (e) => setNewDisplayName(e.target.value),
								placeholder: "Nama Tampilan",
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "password",
								required: true,
								minLength: 8,
								value: newPassword,
								onChange: (e) => setNewPassword(e.target.value),
								placeholder: "Kata sandi (min 8)",
								className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "number",
									min: 1,
									max: 25,
									value: newMaxBots,
									onChange: (e) => setNewMaxBots(Math.max(1, Number(e.target.value) || 5)),
									title: "Maksimal bot WhatsApp",
									className: "w-16 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-2 text-center font-mono text-[var(--md-on-surface)]"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "submit",
									disabled: busy,
									className: "flex-1 rounded-lg bg-[var(--md-primary-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45",
									children: "Tambah"
								})]
							})
						]
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "max-h-72 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]",
					children: loading ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "p-4 text-xs text-[var(--md-on-surface-variant)]",
						children: "Memuat daftar akun..."
					}) : users.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "p-4 text-xs text-[var(--md-on-surface-variant)]",
						children: "Belum ada akun pengguna."
					}) : users.map((u) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "p-3.5 text-xs space-y-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-semibold text-[var(--md-on-surface)]",
											children: u.displayName
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "font-mono text-[11px] text-[var(--md-primary)]",
											children: ["@", u.username]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: `rounded border px-1.5 py-0.5 font-mono text-[11px] ${u.role === "ADMIN" ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]"}`,
											children: u.role
										}),
										u.disabled && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "rounded border border-[#F43F5E]/45 bg-[#F43F5E]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#9F1239] dark:text-[#FB7185]",
											children: "NONAKTIF"
										})
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
									children: [
										"ID: ",
										u.id,
										" · Kuota Maks: ",
										u.maxBots,
										" bot"
									]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => {
											setResetTargetId(resetTargetId === u.id ? null : u.id);
											setResetPasswordInput("");
										},
										className: "inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Reset Sandi" })]
									}),
									u.id !== "admin" && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										disabled: busy,
										onClick: () => void handleToggleDisabled(u),
										className: `inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium ${u.disabled ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]"}`,
										children: u.disabled ? /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Aktifkan" })] }) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx(Ban, { className: "h-3 w-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Nonaktifkan" })] })
									}),
									u.id === "admin" && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "inline-flex items-center gap-1 text-[11px] text-[var(--md-primary)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Owner" })]
									})
								]
							})]
						}), resetTargetId === u.id && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex gap-2 pt-1",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "password",
								minLength: 8,
								value: resetPasswordInput,
								onChange: (e) => setResetPasswordInput(e.target.value),
								placeholder: "Kata sandi baru (min. 8 karakter)",
								className: "flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 text-xs text-[var(--md-on-surface)]"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								disabled: busy || resetPasswordInput.length < 8,
								onClick: () => void handleResetPassword(u.id),
								className: "rounded-lg bg-[var(--md-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45",
								children: "Simpan"
							})]
						})]
					}, u.id))
				})
			]
		})
	});
};
// src/components/ConfirmActionModal.tsx
var ConfirmActionModal = ({ open, title, description, confirmLabel = "Ya, Hapus", cancelLabel = "Batal", confirmTone = "danger", busy = false, onConfirm, onCancel }) => {
	import_react.useEffect(() => {
		if (!open) return;
		const onKeyDown = (e) => {
			if (e.key === "Escape" && !busy) onCancel();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [
		open,
		busy,
		onCancel
	]);
	if (!open) return null;
	const isPrimary = confirmTone === "primary";
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-surface-dim)]/80 p-4 backdrop-blur-xs",
		role: "dialog",
		"aria-modal": "true",
		"aria-labelledby": "cuyara-confirm-modal-title",
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "w-full max-w-md rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 shadow-2xl space-y-4",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex items-start justify-between gap-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-start gap-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: `mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${isPrimary ? "border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-[#F43F5E]/40 bg-[#F43F5E]/15 text-[#9F1239] dark:text-[#FB7185]"}`,
						children: /* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
							className: "h-4 w-4",
							"aria-hidden": "true"
						})
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						id: "cuyara-confirm-modal-title",
						className: "font-display text-base font-bold text-[var(--md-on-surface)]",
						children: title
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "mt-1 text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
						children: description
					})] })]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					disabled: busy,
					onClick: onCancel,
					"aria-label": cancelLabel,
					className: "rounded-lg p-1 text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)] hover:text-[var(--md-on-surface)] disabled:opacity-45",
					children: /* @__PURE__ */ import_jsx_runtime.jsx(X, {
						className: "h-4 w-4",
						"aria-hidden": "true"
					})
				})]
			}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-center justify-end gap-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					disabled: busy,
					onClick: onCancel,
					className: "min-h-[36px] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-black/[0.14] dark:hover:border-white/[0.14] disabled:opacity-45",
					children: cancelLabel
				}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					disabled: busy,
					onClick: () => void onConfirm(),
					className: `min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-45 ${isPrimary ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)] hover:brightness-110" : "bg-[#F43F5E] text-white hover:bg-[#E11D48]"}`,
					children: busy ? "Memproses..." : confirmLabel
				})]
			})]
		})
	});
};
// src/components/OnboardingGuideModal.tsx
var OnboardingGuideModal = ({ open, language, onClose, onJumpToSection }) => {
	const scrollBodyRef = import_react.useRef(null);
	import_react.useEffect(() => {
		if (!open) return;
		if (scrollBodyRef.current) scrollBodyRef.current.scrollTop = 0;
		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		const handleKeyDown = (e) => {
			if (e.key === "Escape") onClose();
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => {
			document.body.style.overflow = prevOverflow;
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [open, onClose]);
	if (!open) return null;
	const isId = language === "id";
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		role: "dialog",
		"aria-modal": "true",
		"aria-labelledby": "onboarding-guide-title",
		onClick: onClose,
		className: "fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/45 dark:bg-black/65 p-3 sm:p-6 backdrop-blur-[6px]",
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			onClick: (e) => e.stopPropagation(),
			className: "flex max-h-[92dvh] sm:max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] lg-modal-glass",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex shrink-0 items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] px-4 py-3.5 sm:px-6 sm:py-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2.5 min-w-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(BookOpen, { className: "h-5 w-5 shrink-0 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								id: "onboarding-guide-title",
								className: "font-display text-base sm:text-lg font-bold text-[var(--md-on-surface)] truncate",
								children: isId ? "Panduan Cepat CUYARA Core" : "CUYARA Core Quick Start Guide"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] sm:text-xs text-[var(--md-on-surface-variant)] truncate",
								children: isId ? "Langkah penting dari Multi-Bot, pairing QR, hingga #DASBOR lokal." : "Essential steps from Multi-Bot and QR pairing to local #DASBOR."
							})]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: onClose,
						"aria-label": "Tutup panduan",
						className: "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "h-4 w-4" })
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					ref: scrollBodyRef,
					className: "flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5",
					children: /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "grid gap-3 sm:gap-3.5 sm:grid-cols-2",
						children: [
							{
								icon: Bot,
								title: isId ? "1. Tambah & Kelola Beberapa Bot" : "1. Add & Manage Multiple Bots",
								body: isId ? "Buka menu Multi-Bot untuk membuat instance WhatsApp baru (mis. Nomor Pribadi & Nomor Toko). Setiap bot memiliki folder sesi, log, dan konfigurasi terisolasi." : "Open Multi-Bot to create separate WhatsApp instances. Each bot has isolated session, logs, and configuration storage.",
								actionLabel: isId ? "Buka Multi-Bot" : "Open Multi-Bot",
								target: "bots"
							},
							{
								icon: QrCode,
								title: isId ? "2. Pairing WhatsApp (QR Code / Pairing Code)" : "2. WhatsApp Pairing (QR / Code)",
								body: isId ? "Pilih bot aktif, buka Pairing & Session, klik Request QR. Scan QR lewat WhatsApp HP → Setelan → Perangkat Tertaut → Tautkan Perangkat. Setelah tersambung, otomatis berjalan." : "Select an active bot, open Pairing & Session, click Request QR, and scan from WhatsApp → Linked Devices.",
								actionLabel: isId ? "Buka Pairing" : "Open Pairing",
								target: "pairing"
							},
							{
								icon: RefreshCw,
								title: isId ? "3. Start, Stop, Reconnect & Putus Koneksi" : "3. Start, Stop & Reconnect",
								body: isId ? "Gunakan tombol Start / Stop / Reconnect di bar kontrol atas. Jika status RECONNECTING atau DISCONNECTED karena jaringan/reset WA, klik Reconnect. Jika sesi ditolak WhatsApp (loggedOut), klik Hapus Session lalu scan QR ulang." : "Use Start / Stop / Reconnect in the top bar. If loggedOut occurs, delete session and scan QR again.",
								actionLabel: isId ? "Lihat Terminal Bot" : "Open Bot Terminal",
								target: "logs"
							},
							{
								icon: ShieldCheck,
								title: isId ? "4. Mode SELF vs PUBLIC" : "4. SELF vs PUBLIC Mode",
								body: isId ? "Mode SELF (default aman): hanya nomor owner/bot sendiri yang bisa memicu perintah (#menu, #qr, #pdf, dll). Mode PUBLIC: semua kontak/grup (kecuali yang diblokir whitelist/blacklist) bisa memakai perintah publik. Ganti lewat tab Fitur Bot atau ketik #self / #public." : "SELF mode restricts commands to the bot owner. PUBLIC mode enables public commands for other chats.",
								actionLabel: isId ? "Atur Fitur Bot" : "Open Features",
								target: "features"
							},
							{
								icon: Terminal,
								title: isId ? "5. Fitur & Perintah Aktif (Dengan / Tanpa Prefix)" : "5. Active Features & Flexible Commands",
								body: isId ? "Perintah mendukung tanpa prefix di awal pesan atau dengan #, /, ., ! (mis. menu atau #menu): Auto Read/Like Status, Private Chat Forwarder, Message Scheduler (#jadwal), Reminder & To-Do (#ingat/#todo), Personal Vault (#save), #qr, #pdf, #sa, & QRIS." : "Commands support optional prefix (#, /, ., !, or plain menu at start): Auto Read/Like Status, Private Forwarder, #jadwal, #ingat/#todo, Personal Vault (#save), #qr, #pdf, #sa, & QRIS.",
								actionLabel: isId ? "Buka QR & PDF Tools" : "Open QR & PDF",
								target: "qr-pdf-tools"
							},
							{
								icon: Smartphone,
								title: isId ? "6. Runtime Lokal Android & #DASBOR Wi-Fi" : "6. On-Device Android Runtime & #DASBOR LAN",
								body: isId ? "Bot berjalan langsung di HP Anda tanpa VPS atau Server URL eksternal. Aktifkan PIN Owner lokal, izinkan Notifikasi, pilih Baterai Unrestricted, dan ketik #DASBOR di WhatsApp untuk membuka dashboard dari perangkat lain di Wi-Fi/LAN yang sama." : "The bot runs locally on your phone with zero VPS or external server URL. Set your local Owner PIN, allow Notifications + Unrestricted Battery, and send #DASBOR on WhatsApp to open the LAN dashboard on your Wi-Fi.",
								actionLabel: isId ? "Cek System Control" : "System Control",
								target: "system-control"
							}
						].map((sec) => {
							const Icon = sec.icon;
							return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-col justify-between rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-start gap-2 text-sm font-bold text-[var(--md-on-surface)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Icon, { className: "h-4 w-4 text-[var(--md-primary)] shrink-0 mt-0.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "leading-snug",
											children: sec.title
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
										children: sec.body
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => {
										onJumpToSection(sec.target);
										onClose();
									},
									className: "inline-flex min-h-[34px] items-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 text-[11px] font-semibold text-[var(--md-primary)] hover:border-[var(--md-primary)]/60",
									children: [sec.actionLabel, " →"]
								}) })]
							}, sec.title);
						})
					})
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex shrink-0 flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-t border-black/[0.07] dark:border-white/[0.08] bg-[var(--md-surface-container-low)]/85 px-4 py-3 sm:px-6 text-xs text-[#92400E] dark:text-[#FBBF24]",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-start sm:items-center gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "h-4 w-4 shrink-0 mt-0.5 sm:mt-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "leading-snug text-[11px] sm:text-xs",
							children: isId ? "Keamanan: Simpan kode pemulihan PIN Owner secara offline dan jangan bagikan tautan token #DASBOR ke orang lain." : "Security: Store your Owner PIN recovery codes offline and never share #DASBOR token links publicly."
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: onClose,
						className: "w-full sm:w-auto min-h-[38px] sm:min-h-[34px] shrink-0 rounded-full bg-[var(--md-primary)] px-5 py-1.5 font-semibold text-[var(--md-on-primary)] hover:brightness-105",
						children: isId ? "Mengerti" : "Got it"
					})]
				})
			]
		})
	});
};
// src/components/OwnerReauthModal.tsx
var OwnerReauthModal = ({ open, reason, onClose, onVerified }) => {
	const [pin, setPin] = import_react.useState("");
	const [busy, setBusy] = import_react.useState(false);
	const [errorMsg, setErrorMsg] = import_react.useState(null);
	if (!open) return null;
	const handleSubmit = async (e) => {
		e.preventDefault();
		setErrorMsg(null);
		setBusy(true);
		try {
			const res = await controlApiClient.reauthLocalOwner(pin);
			setOwnerReauthToken(res.reauthToken, res.reauthExpiresAtMs);
			setPin("");
			onVerified(res.reauthExpiresAtMs);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Verifikasi ulang PIN Owner gagal.");
		} finally {
			setBusy(false);
		}
	};
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center bg-black/45 dark:bg-black/65 backdrop-blur-[6px] p-4",
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "w-full max-w-md rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 shadow-2xl space-y-4",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-start justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, { className: "h-5 w-5 text-[var(--md-primary)] shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "font-display text-base font-bold text-[var(--md-on-surface)]",
							children: "Konfirmasi Ulang PIN Owner"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-[11px] text-[var(--md-on-surface-variant)]",
							children: "Izin berlaku 10 menit untuk tindakan sensitif."
						})] })]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: onClose,
						"aria-label": "Tutup",
						className: "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "h-4 w-4" })
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-xs text-[var(--md-on-surface-variant)] leading-relaxed",
					children: reason || "Pengaturan sensitif (hapus sesi/bot, API key AI, pembayaran, plugin custom, backup, PIN Owner, atau kontrol #DASBOR LAN) memerlukan verifikasi ulang PIN Owner."
				}),
				errorMsg && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "rounded-lg border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#9F1239] dark:text-[#FB7185]",
					children: errorMsg
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
					onSubmit: (e) => void handleSubmit(e),
					className: "space-y-3 text-xs",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
						className: "block text-[var(--md-on-surface-variant)] mb-1",
						children: "PIN / Kata Sandi Owner"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
						type: "password",
						required: true,
						autoFocus: true,
						value: pin,
						onChange: (e) => setPin(e.target.value),
						placeholder: "Masukkan PIN Owner",
						className: "w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-sm text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
					})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex justify-end gap-2 pt-1",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: onClose,
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]",
							children: "Batal"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "submit",
							disabled: busy || !pin.trim(),
							className: "inline-flex items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: busy ? "Memverifikasi..." : "Verifikasi & Lanjutkan" })]
						})]
					})]
				})
			]
		})
	});
};
// src/components/CorePrimitives.tsx
function CoreCard({ children, className = "", elevated = false, compact = false, as: Tag = "section" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsx(Tag, {
		className: `rounded-[24px] ${elevated ? "lg-surface-elevated" : "lg-surface"} ${compact ? "p-4" : "p-5"} ${className}`,
		children
	});
}
function CoreSectionHeader({ title, subtitle, action, className = "" }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: `flex flex-wrap items-start justify-between gap-3 ${className}`,
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "min-w-0",
			children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
				className: "font-display text-base font-semibold tracking-tight text-[var(--md-on-surface)] sm:text-lg [text-wrap:balance]",
				children: title
			}), subtitle ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
				className: "mt-1 text-xs leading-relaxed text-[var(--md-on-surface-variant)] sm:text-sm",
				children: subtitle
			}) : null]
		}), action ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
			className: "shrink-0",
			children: action
		}) : null]
	});
}
function CoreStatTile({ label, value, detail, tone = "neutral", mono = false }) {
	const toneCls = CORE_TONE_CLASSES[tone];
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "rounded-[18px] lg-surface-subtle px-3.5 py-3",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("p", {
				className: "text-xs font-medium text-[var(--md-on-surface-variant)]",
				children: label
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("p", {
				className: `mt-1 text-base font-semibold tracking-tight sm:text-lg ${mono ? "font-mono tabular-nums" : "font-display tabular-nums"} ${tone === "neutral" ? "text-[var(--md-on-surface)]" : toneCls.text}`,
				children: value
			}),
			detail ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
				className: "mt-1 text-[11px] leading-snug text-[var(--md-on-surface-muted)]",
				children: detail
			}) : null
		]
	});
}
function CoreStatusTag({ label, tone = "neutral", icon }) {
	const cls = CORE_TONE_CLASSES[tone];
	const defaultIcon = tone === "emerald" ? /* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, { className: "h-3.5 w-3.5 shrink-0" }) : tone === "warning" ? /* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "h-3.5 w-3.5 shrink-0" }) : tone === "error" ? /* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, { className: "h-3.5 w-3.5 shrink-0" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Info, { className: "h-3.5 w-3.5 shrink-0" });
	return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
		className: `inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${cls.surface} ${cls.border} ${cls.text}`,
		children: [icon ?? defaultIcon, /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: label })]
	});
}
function CoreActionButton({ variant = "secondary", size = "md", loading = false, icon, children, className = "", disabled, type = "button", ...rest }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
		type,
		disabled: disabled || loading,
		className: `cuyara-btn-interactive inline-flex items-center justify-center rounded-full border whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]/70 disabled:opacity-45 ${variant === "primary" ? "border-transparent bg-[var(--md-primary)] text-[var(--md-on-primary)] font-semibold hover:brightness-105" : variant === "telemetry" ? "border-[var(--md-outline)] bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] font-medium hover:brightness-110" : variant === "danger" ? "border-[#F43F5E]/40 bg-[#F43F5E]/15 text-[#9F1239] dark:text-[#FB7185] font-medium hover:bg-[#F43F5E]/25" : variant === "ghost" ? "border-transparent bg-transparent text-[var(--md-on-surface-variant)] hover:bg-black/[0.045] dark:hover:bg-white/[0.06] hover:text-[var(--md-on-surface)]" : "border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/85 text-[var(--md-on-surface)] font-medium hover:border-[var(--md-outline)] hover:bg-[var(--md-surface-container-highest)]"} ${size === "sm" ? "min-h-[36px] px-3.5 py-1.5 text-xs gap-1.5" : "min-h-[40px] px-5 py-2 text-xs sm:text-sm gap-2"} ${className}`,
		...rest,
		children: [loading ? /* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: "h-3.5 w-3.5 animate-spin shrink-0" }) : icon, /* @__PURE__ */ import_jsx_runtime.jsx("span", { children })]
	});
}
function CoreErrorBanner({ title, message, actionLabel, onAction, tone = "error" }) {
	const cls = CORE_TONE_CLASSES[tone];
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		role: "alert",
		className: `flex flex-wrap items-start justify-between gap-3 rounded-[20px] border p-4 ${cls.surface} ${cls.border}`,
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "flex items-start gap-3 min-w-0",
			children: [tone === "warning" ? /* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: `mt-0.5 h-4 w-4 shrink-0 ${cls.icon}` }) : /* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, { className: `mt-0.5 h-4 w-4 shrink-0 ${cls.icon}` }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "min-w-0",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: `text-xs font-semibold sm:text-sm ${cls.text}`,
					children: title
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "mt-0.5 text-xs leading-relaxed text-[var(--md-on-surface)] break-words",
					children: message
				})]
			})]
		}), actionLabel && onAction ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
			variant: tone === "warning" ? "secondary" : "danger",
			size: "sm",
			onClick: onAction,
			children: actionLabel
		}) : null]
	});
}
function CoreEmptyState({ title, description, action }) {
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "flex flex-col items-center justify-center rounded-[24px] border border-dashed border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]/75 px-6 py-8 text-center",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("p", {
				className: "text-sm font-semibold text-[var(--md-on-surface)]",
				children: title
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("p", {
				className: "mt-1.5 max-w-md text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
				children: description
			}),
			action ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "mt-4",
				children: action
			}) : null
		]
	});
}
// src/components/TechnicalDrawer.tsx
var DRAWER_TABS = [
	{
		id: "runtime",
		labelId: "Runtime Node",
		labelEn: "Node Runtime",
		icon: Cpu
	},
	{
		id: "whatsapp",
		labelId: "Transport WA",
		labelEn: "WA Transport",
		icon: Wifi
	},
	{
		id: "plugins",
		labelId: "Plugin Host",
		labelEn: "Plugin Host",
		icon: PlugZap
	},
	{
		id: "bridge",
		labelId: "Bridge Android",
		labelEn: "Android Bridge",
		icon: Smartphone
	},
	{
		id: "reliability",
		labelId: "Diagnostik",
		labelEn: "Diagnostics",
		icon: ShieldAlert
	}
];
var TechnicalDrawer = ({ open, initialTab = "runtime", language = "id", experienceMode, onChangeExperienceMode, onClose, botInfo, systemMonitor, pluginSnapshot, localRuntimeStatus, reliabilitySnap, isMockMode, onRefreshMonitor }) => {
	const isId = language === "id";
	const [activeTab, setActiveTab] = import_react.useState(initialTab);
	const [refreshing, setRefreshing] = import_react.useState(false);
	import_react.useEffect(() => {
		if (open) setActiveTab(initialTab);
	}, [open, initialTab]);
	import_react.useEffect(() => {
		if (!open) return;
		const onKey = (e) => {
			if (e.key === "Escape") onClose();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [open, onClose]);
	if (!open) return null;
	const uptimeSec = Math.floor((botInfo.uptimeMs ?? 0) / 1e3);
	const formattedUptime = uptimeSec >= 3600 ? `${Math.floor(uptimeSec / 3600)}j ${Math.floor(uptimeSec % 3600 / 60)}m` : uptimeSec >= 60 ? `${Math.floor(uptimeSec / 60)}m ${uptimeSec % 60}d` : `${uptimeSec}d`;
	const plugins = pluginSnapshot?.plugins ?? [];
	const erroredPlugins = plugins.filter((p) => Boolean(p.lastError));
	const handleRefresh = async () => {
		if (!onRefreshMonitor) return;
		setRefreshing(true);
		try {
			await onRefreshMonitor();
		} finally {
			setRefreshing(false);
		}
	};
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: "fixed inset-0 z-50 flex justify-end bg-[var(--md-surface-dim)]/75 backdrop-blur-xs",
		role: "dialog",
		"aria-modal": "true",
		"aria-label": isId ? "Drawer Teknis Lanjutan" : "Advanced Technical Drawer",
		onClick: onClose,
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("aside", {
			onClick: (e) => e.stopPropagation(),
			className: "flex h-full w-full max-w-xl flex-col border-l border-black/[0.08] dark:border-white/[0.08] lg-modal-glass",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-start justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-5 py-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx(Activity, {
									className: "h-4 w-4 text-[var(--md-primary)] shrink-0",
									"aria-hidden": "true"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
									className: "font-display text-base font-bold text-[var(--md-on-surface)]",
									children: isId ? "Inspector Teknis Core" : "Core Technical Inspector"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatusTag, {
									tone: reliabilitySnap.lifecycleState === "READY" ? "emerald" : "cyan",
									label: reliabilitySnap.lifecycleState
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-1 text-xs text-[var(--md-on-surface-variant)]",
							children: isId ? "Telemetri runtime nyata tersanitasi — tanpa kredensial, token, atau sesi pairing." : "Sanitized live runtime telemetry — zero credentials, tokens, or pairing keys."
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: onClose,
						"aria-label": isId ? "Tutup Drawer Teknis" : "Close Technical Drawer",
						className: "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:border-black/[0.14] dark:hover:border-white/[0.14] hover:text-[var(--md-on-surface)]",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(X, {
							className: "h-4 w-4",
							"aria-hidden": "true"
						})
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "border-b border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]/70 px-5 py-3 space-y-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: isId ? "Mode Antarmuka Utama:" : "Primary Interface Mode:"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-0.5 text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => onChangeExperienceMode("BEGINNER"),
								className: `rounded-md px-2.5 py-1 font-medium whitespace-nowrap ${experienceMode === "BEGINNER" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
								children: isId ? "Terpandu (Pemula)" : "Beginner Guided"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => onChangeExperienceMode("ADVANCED"),
								className: `rounded-md px-2.5 py-1 font-medium whitespace-nowrap ${experienceMode === "ADVANCED" ? "bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
								children: isId ? "Teknis Lanjutan" : "Advanced"
							})]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "flex items-center gap-1 overflow-x-auto pb-0.5",
						children: DRAWER_TABS.map((tab) => {
							const Icon = tab.icon;
							const active = activeTab === tab.id;
							return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => setActiveTab(tab.id),
								className: `inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${active ? "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-transparent bg-transparent text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)] hover:text-[var(--md-on-surface)]"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Icon, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? tab.labelId : tab.labelEn })]
							}, tab.id);
						})
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex-1 overflow-y-auto p-5 space-y-4 text-xs",
					children: [
						activeTab === "runtime" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: isId ? "Siklus Runtime" : "Runtime Lifecycle",
										value: botInfo.runtimeState ?? reliabilitySnap.lifecycleState,
										tone: "cyan"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: isId ? "Uptime Aktual" : "Actual Uptime",
										value: formattedUptime,
										tone: "emerald"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: "Node.js / Engine",
										value: systemMonitor?.nodeVersion ?? "Embedded"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: "Memory RSS / Heap",
										value: systemMonitor ? `${systemMonitor.memoryRssMb} MB / ${systemMonitor.heapUsedMb} MB` : "N/A"
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: isId ? "Antrean Proses Aktif (Queue & Thermal)" : "Active Process Queues & Thermal"
								}), systemMonitor ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-2 gap-2 font-mono text-[11px] text-[var(--md-on-surface)] tabular-nums",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: ["Story Queue: ", systemMonitor.performance?.queues.story.pending ?? 0] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: ["Media Queue: ", systemMonitor.performance?.queues.media.pending ?? 0] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: ["Background Tasks: ", systemMonitor.performance?.queues.background.pending ?? 0] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: ["AI Queue: ", systemMonitor.performance?.queues.aiReply.pending ?? 0] }),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "col-span-2 text-[var(--md-on-surface-variant)]",
											children: [
												"Thermal: ",
												systemMonitor.powerThermal?.thermalState ?? "NORMAL",
												" · Active Workers:",
												" ",
												(systemMonitor.performance?.queues.story.active ?? 0) + (systemMonitor.performance?.queues.media.active ?? 0) + (systemMonitor.performance?.queues.background.active ?? 0) + (systemMonitor.performance?.queues.aiReply.active ?? 0)
											]
										})
									]
								}) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)]",
									children: isId ? "Snapshot monitor sistem belum diterima. Ketuk Segarkan Data di bawah." : "System monitor snapshot not yet loaded."
								})]
							})]
						}),
						activeTab === "whatsapp" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: isId ? "Status Koneksi WA" : "WA Connection State",
										value: botInfo.unifiedConnectionState ?? botInfo.connectionState,
										tone: botInfo.connectionState === "CONNECTED" ? "emerald" : botInfo.unifiedConnectionState === "SESSION_RESTORING" || botInfo.connectionState === "NETWORK_OFFLINE" || botInfo.connectionState === "RECONNECTING" ? "cyan" : botInfo.unifiedConnectionState === "SESSION_INVALID" || botInfo.unifiedConnectionState === "RECOVERY_FAILED" ? "error" : "warning"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: isId ? "Pemulihan Reconnect" : "Reconnect Status",
										value: botInfo.reconnectRecoveryStatus ?? "IDLE",
										tone: "cyan"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: isId ? "Percobaan & Jaringan" : "Attempts & Network",
										value: `#${botInfo.reconnectAttempts ?? 0} · ${botInfo.networkState ?? "UNKNOWN"}`
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: isId ? "Status Sesi Auth" : "Auth Session State",
										value: resolveAuthSessionDisplay({
											info: botInfo,
											hydrated: true,
											language
										}).label,
										tone: botInfo.authSessionStatus === "AUTH_SESSION_INVALID" || botInfo.connectionState === "LOGGED_OUT" ? "error" : hasPersistedBotSession(botInfo) ? "emerald" : "warning"
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: isId ? "Detail Sesi Akun Aktif (Tersanitasi)" : "Active Account Telemetry"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("dl", {
									className: "space-y-1.5 font-mono text-[11px]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "Bot Profile ID:"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "text-[var(--md-on-surface)]",
												children: botInfo.botId ?? "default"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "Transport Mode:"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "text-[var(--md-on-surface)]",
												children: isMockMode ? "Web Preview Mock" : "Baileys Real Socket"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "Detailed State:"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "text-[var(--md-primary)]",
												children: botInfo.detailedState ?? botInfo.connectionState
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "Session Present:"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "text-[var(--md-on-surface)]",
												children: hasPersistedBotSession(botInfo) ? `Yes (${botInfo.authSessionStatus ?? botInfo.sessionState ?? "VALID"} · Isolated Core)` : "No"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "Network Online:"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "text-[var(--md-on-surface)]",
												children: botInfo.networkOnline === false ? "false (OFFLINE)" : botInfo.networkOnline === true ? `true (${botInfo.networkTransport ?? "ONLINE"})` : "UNKNOWN"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "Recovery Backoff:"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("dd", {
												className: "text-[var(--md-on-surface)]",
												children: [typeof botInfo.currentRetryDelayMs === "number" ? `${Math.round(botInfo.currentRetryDelayMs / 1e3)}s` : "-", botInfo.recoveryResult ? ` · ${botInfo.recoveryResult}` : ""]
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "Last Reconnect Reason:"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "text-[var(--md-on-surface)] text-right",
												children: botInfo.lastReconnectReason || "-"
											})]
										})
									]
								})]
							})]
						}),
						activeTab === "plugins" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-3 gap-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: "Total Plugin",
										value: plugins.length,
										tone: "cyan"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: "Aktif",
										value: plugins.filter((p) => p.enabled).length,
										tone: "emerald"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
										label: "Error",
										value: erroredPlugins.length,
										tone: erroredPlugins.length > 0 ? "error" : "neutral"
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: "OpenPluginHost Registry"
								}), plugins.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)]",
									children: isId ? "Tidak ada plugin terdaftar saat ini." : "No plugins registered."
								}) : /* @__PURE__ */ import_jsx_runtime.jsx("ul", {
									className: "divide-y divide-black/[0.08] dark:divide-white/[0.08]",
									children: plugins.map((plugin) => /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
										className: "py-2 flex items-start justify-between gap-3",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "min-w-0",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "font-medium text-[var(--md-on-surface)] truncate",
													children: plugin.name
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "font-mono text-[11px] text-[var(--md-on-surface-muted)]",
													children: [
														plugin.id,
														" · v",
														plugin.version
													]
												}),
												plugin.lastError ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-1 text-[11px] text-[#9F1239] dark:text-[#FB7185]",
													children: plugin.lastError
												}) : null
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: `font-mono text-[11px] shrink-0 ${plugin.lastError ? "text-[#9F1239] dark:text-[#FB7185]" : plugin.enabled ? "text-[var(--md-primary)]" : "text-[var(--md-on-surface-muted)]"}`,
											children: plugin.lastError ? "ERROR" : plugin.enabled ? "ENABLED" : "DISABLED"
										})]
									}, plugin.id))
								})]
							})]
						}),
						activeTab === "bridge" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-2 gap-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
									label: "Native Mode",
									value: localRuntimeStatus?.runtimeEngine === "ANDROID_NATIVE" ? "Android APK Bridge" : "Web Browser",
									tone: "cyan"
								}), /* @__PURE__ */ import_jsx_runtime.jsx(CoreStatTile, {
									label: "Local Runtime",
									value: localRuntimeStatus?.state ?? (isMockMode ? "MOCK_PREVIEW" : reliabilitySnap.lifecycleState),
									tone: localRuntimeStatus?.state === "ERROR" || !localRuntimeStatus && !isMockMode && (!reliabilitySnap.reachable || reliabilitySnap.lifecycleState === "UNAVAILABLE") ? "error" : !localRuntimeStatus && !isMockMode && (reliabilitySnap.lifecycleState === "STARTING" || reliabilitySnap.lifecycleState === "RESTARTING") ? "warning" : "emerald"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: "__CuyaraCoreSystemBridge Status (Sanitized)"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("dl", {
									className: "space-y-1.5 font-mono text-[11px]",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "Package Target:"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "text-[var(--md-primary)]",
												children: "com.cuyara.core"
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "Loopback Port:"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "text-[var(--md-on-surface)]",
												children: localRuntimeStatus?.port ?? (isMockMode ? "Mock Preview" : typeof window !== "undefined" && window.location.port ? window.location.port : "HTTP Origin")
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "Server Running:"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "text-[var(--md-on-surface)]",
												children: localRuntimeStatus ? String(localRuntimeStatus.state === "LISTENING") : isMockMode ? "false (mock)" : String(reliabilitySnap.ready && reliabilitySnap.reachable)
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "Storage Isolation:"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "text-[var(--md-primary)]",
												children: "core_bot / core_data / core_downloads"
											})]
										})
									]
								})]
							})]
						}),
						activeTab === "reliability" && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "space-y-4",
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: isId ? "Jejak Diagnostik Request (Terbaru)" : "Recent Request Diagnostics"
								}), reliabilitySnap.diagnostics.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[var(--md-on-surface-variant)]",
									children: isId ? "Belum ada catatan kegagalan API pada sesi ini." : "No recent API failure traces."
								}) : /* @__PURE__ */ import_jsx_runtime.jsx("ul", {
									className: "divide-y divide-black/[0.08] dark:divide-white/[0.08]",
									children: reliabilitySnap.diagnostics.slice(0, 12).map((d) => /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
										className: "py-2 space-y-1",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex items-center justify-between gap-2 font-mono text-[11px]",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: d.lifecycleState === "READY" ? "text-[#065F46] dark:text-[#34D399]" : "text-[#9F1239] dark:text-[#FB7185]",
													children: [
														d.domain,
														" ",
														d.endpoint
													]
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-[var(--md-on-surface-muted)]",
													children: d.localTime
												})]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[11px] text-[var(--md-on-surface)]",
												children: d.message
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "font-mono text-[11px] text-[var(--md-on-surface-muted)]",
												children: [
													"id:",
													d.correlationId,
													" · ",
													d.category,
													d.httpStatus ? ` · HTTP ${d.httpStatus}` : ""
												]
											})
										]
									}, d.id))
								})]
							})
						})
					]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center justify-between gap-3 border-t border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-5 py-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "font-mono text-[11px] text-[var(--md-on-surface-muted)]",
						children: "CUYARA Core · Obsidian Emerald"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2",
						children: [onRefreshMonitor ? /* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
							variant: "telemetry",
							size: "sm",
							loading: refreshing,
							onClick: () => void handleRefresh(),
							children: isId ? "Segarkan Data" : "Refresh"
						}) : null, /* @__PURE__ */ import_jsx_runtime.jsx(CoreActionButton, {
							variant: "secondary",
							size: "sm",
							onClick: onClose,
							children: isId ? "Tutup" : "Close"
						})]
					})]
				})
			]
		})
	});
};
// src/core/releaseNotifier.ts
var APP_CURRENT_VERSION = "1.2.0";
var APP_PACKAGE_ID = "com.cuyara.core";
var PUBLIC_RELEASES_REPO_SLUG = "itsmecuya/CUYARA-Core";
var GITHUB_RELEASES_PAGE_URL = `https://github.com/${PUBLIC_RELEASES_REPO_SLUG}/releases`;
var COMMUNITY_WHATSAPP_URL = "https://chat.whatsapp.com/JPFnTYtMgWk3ZTT5zk7q7d?s=cl&p=a&iam=2";
var GITHUB_RELEASES_API_URL = `https://api.github.com/repos/${PUBLIC_RELEASES_REPO_SLUG}/releases/latest`;
var GITHUB_RELEASES_LIST_API_URL = `https://api.github.com/repos/${PUBLIC_RELEASES_REPO_SLUG}/releases?per_page=1`;
var GITHUB_TAGS_API_URL = `https://api.github.com/repos/${PUBLIC_RELEASES_REPO_SLUG}/tags?per_page=1`;
var GITHUB_WELCOME_CONFIG_URL = "https://raw.githubusercontent.com/itsmecuya/CUYARA-Core/main/cuyara-welcome.json";
var WELCOME_DISMISSED_STORAGE_KEY = "cuyara_core_welcome_dismissed_version_v1";
function getInstalledAppVersionInfo() {
	if (typeof window !== "undefined") {
		const bridge = window.__CuyaraCoreSystemBridge;
		if (bridge && typeof bridge.getAppVersionInfoJson === "function") try {
			const raw = bridge.getAppVersionInfoJson();
			const parsed = JSON.parse(raw);
			const code = Number(parsed.versionCode);
			return {
				packageName: typeof parsed.packageName === "string" && parsed.packageName.trim() ? parsed.packageName.trim() : APP_PACKAGE_ID,
				versionName: typeof parsed.versionName === "string" && parsed.versionName.trim() ? parsed.versionName.trim() : APP_CURRENT_VERSION,
				versionCode: Number.isInteger(code) && code > 0 ? code : 3,
				isNativeAndroid: true
			};
		} catch {}
	}
	return {
		packageName: APP_PACKAGE_ID,
		versionName: APP_CURRENT_VERSION,
		versionCode: 3,
		isNativeAndroid: false
	};
}
function isPreReleaseVersion(versionName) {
	const parsed = parseVersion(versionName);
	return Boolean(parsed?.prerelease);
}
function getReleaseChannelLabel(versionName) {
	const pre = parseVersion(versionName)?.prerelease ?? "";
	if (!pre) return "Stable";
	if (/(?:^|\.)rc(?:\.|\d|$)/i.test(pre)) return "Release Candidate";
	return "Pre-Release";
}
function formatInstalledVersionLabel(installed = getInstalledAppVersionInfo()) {
	return `v${installed.versionName} (Build ${installed.versionCode})`;
}
function parseVersion(raw) {
	const cleaned = raw.trim().replace(/^v/i, "");
	const match = /^(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?/.exec(cleaned);
	if (!match) return null;
	return {
		major: Number(match[1]) || 0,
		minor: Number(match[2] ?? 0) || 0,
		patch: Number(match[3] ?? 0) || 0,
		prerelease: match[4] ? match[4].toLowerCase() : null
	};
}
/**
* Returns > 0 if `candidate` is strictly newer than `current`,
* 0 if equal, < 0 if older.
*/
function compareReleaseVersions(current, candidate) {
	const cur = parseVersion(current);
	const cand = parseVersion(candidate);
	if (!cur || !cand) {
		const a = current.trim().replace(/^v/i, "").toLowerCase();
		const b = candidate.trim().replace(/^v/i, "").toLowerCase();
		if (a === b) return 0;
		return b > a ? 1 : -1;
	}
	if (cand.major !== cur.major) return cand.major - cur.major;
	if (cand.minor !== cur.minor) return cand.minor - cur.minor;
	if (cand.patch !== cur.patch) return cand.patch - cur.patch;
	if (cur.prerelease === null && cand.prerelease === null) return 0;
	if (cur.prerelease !== null && cand.prerelease === null) return 1;
	if (cur.prerelease === null && cand.prerelease !== null) return -1;
	if (cur.prerelease === cand.prerelease) return 0;
	return (cand.prerelease ?? "") > (cur.prerelease ?? "") ? 1 : -1;
}
function extractVersionCodeFromText(tagName, releaseName, body) {
	const sources = [
		body ?? "",
		releaseName ?? "",
		tagName ?? ""
	];
	for (const src of sources) {
		if (!src) continue;
		const explicitMatch = /(?:version[\s_-]*code|build[\s_-]*(?:number|code)?|vc)\s*[:=#]?\s*(\d{1,7})\b/i.exec(src);
		if (explicitMatch) {
			const n = Number(explicitMatch[1]);
			if (Number.isInteger(n) && n > 0) return n;
		}
	}
	for (const src of [tagName ?? "", releaseName ?? ""]) {
		if (!src) continue;
		const plusMatch = /\+(\d{1,7})\b/.exec(src);
		if (plusMatch) {
			const n = Number(plusMatch[1]);
			if (Number.isInteger(n) && n > 0) return n;
		}
	}
	return null;
}
function isOfficialReleaseAssetUrl(rawUrl) {
	if (!rawUrl || typeof rawUrl !== "string") return false;
	try {
		const parsed = new URL(rawUrl.trim());
		if (parsed.protocol !== "https:") return false;
		const host = parsed.hostname.toLowerCase();
		if (host === "github.com") return /^\/itsmecuya\/cuyara-core\/releases\/download\/.+/i.test(parsed.pathname);
		if (host === "objects.githubusercontent.com" || host === "release-assets.githubusercontent.com") return true;
		return false;
	} catch {
		return false;
	}
}
function extractSha256ForAsset(asset, body) {
	if (typeof asset.digest === "string") {
		const m = /^sha256:([a-f0-9]{64})$/i.exec(asset.digest.trim());
		if (m) return m[1].toLowerCase();
	}
	const text = typeof body === "string" ? body : "";
	if (!text) return null;
	const escapedName = (asset.name ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	if (escapedName) {
		const fileLineMatch = new RegExp(`([a-f0-9]{64})\\s+\\*?${escapedName}`, "i").exec(text);
		if (fileLineMatch) return fileLineMatch[1].toLowerCase();
	}
	const genericMatch = /sha-?256\s*[:=]\s*`?([a-f0-9]{64})`?/i.exec(text);
	return genericMatch ? genericMatch[1].toLowerCase() : null;
}
function extractOfficialApkAsset(assets, body) {
	if (!Array.isArray(assets) || assets.length === 0) return null;
	const apkCandidates = assets.filter((item) => {
		const name = typeof item?.name === "string" ? item.name.trim() : "";
		const url = typeof item?.browser_download_url === "string" ? item.browser_download_url.trim() : "";
		return name.toLowerCase().endsWith(".apk") && !name.toLowerCase().includes("debug") && isOfficialReleaseAssetUrl(url);
	});
	if (apkCandidates.length === 0) return null;
	const preferred = apkCandidates.find((a) => /arm64|release/i.test(a.name ?? "")) ?? apkCandidates[0];
	return {
		name: String(preferred.name).trim(),
		downloadUrl: String(preferred.browser_download_url).trim(),
		sizeBytes: typeof preferred.size === "number" && preferred.size > 0 ? preferred.size : 0,
		sha256: extractSha256ForAsset(preferred, body)
	};
}
function resolveHasUpdate(currentVersion, currentVersionCode, latestVersion, latestVersionCode) {
	if (latestVersionCode !== null && Number.isInteger(latestVersionCode) && latestVersionCode > 0) return latestVersionCode > currentVersionCode;
	return compareReleaseVersions(currentVersion, latestVersion) > 0;
}
async function checkLatestGitHubRelease(options = {}) {
	const installed = getInstalledAppVersionInfo();
	const fetchFn = options.fetchImpl ?? (typeof fetch !== "undefined" ? fetch : void 0);
	const isOnline = options.isOnline ?? (() => typeof navigator !== "undefined" ? navigator.onLine !== false : true);
	const nowMs = options.nowMs ?? (() => Date.now());
	const currentVersion = options.currentVersion ?? installed.versionName;
	const currentVersionCode = options.currentVersionCode ?? installed.versionCode;
	if (!isOnline()) return {
		status: "offline",
		currentVersion,
		currentVersionCode,
		latestVersion: null,
		latestVersionCode: null,
		releaseName: null,
		releaseNotes: null,
		releaseUrl: GITHUB_RELEASES_PAGE_URL,
		publishedAt: null,
		apkAsset: null,
		isOfficialSource: true,
		hasUpdate: false,
		checkedAtMs: nowMs(),
		errorMessage: "Offline: tidak dapat memeriksa rilis terbaru GitHub."
	};
	if (!fetchFn) return {
		status: "error",
		currentVersion,
		currentVersionCode,
		latestVersion: null,
		latestVersionCode: null,
		releaseName: null,
		releaseNotes: null,
		releaseUrl: GITHUB_RELEASES_PAGE_URL,
		publishedAt: null,
		apkAsset: null,
		isOfficialSource: true,
		hasUpdate: false,
		checkedAtMs: nowMs(),
		errorMessage: "Fetch API tidak tersedia."
	};
	const buildFromRelease = (rel) => {
		const tagName = typeof rel.tag_name === "string" ? rel.tag_name.trim() : "";
		if (!tagName) return null;
		const releaseName = typeof rel.name === "string" && rel.name.trim() ? rel.name.trim() : tagName;
		const releaseNotes = typeof rel.body === "string" && rel.body.trim() ? rel.body.trim() : null;
		const latestVersionCode = extractVersionCodeFromText(tagName, releaseName, releaseNotes);
		const hasUpdate = resolveHasUpdate(currentVersion, currentVersionCode, tagName, latestVersionCode);
		const safeUrl = resolveMarkdownHref(rel.html_url) ?? "https://github.com/itsmecuya/CUYARA-Core/releases";
		const apkAsset = extractOfficialApkAsset(rel.assets, releaseNotes);
		return {
			status: hasUpdate ? "update-available" : "up-to-date",
			currentVersion,
			currentVersionCode,
			latestVersion: tagName,
			latestVersionCode,
			releaseName,
			releaseNotes,
			releaseUrl: safeUrl,
			publishedAt: typeof rel.published_at === "string" ? rel.published_at : null,
			apkAsset,
			isOfficialSource: safeUrl.toLowerCase().startsWith(GITHUB_RELEASES_PAGE_URL.toLowerCase()),
			hasUpdate,
			checkedAtMs: nowMs(),
			errorMessage: null
		};
	};
	try {
		const res = await fetchFn(GITHUB_RELEASES_API_URL, {
			method: "GET",
			cache: "no-cache",
			headers: { Accept: "application/vnd.github+json" }
		});
		if (res.status === 404) {
			const listRes = await fetchFn(GITHUB_RELEASES_LIST_API_URL, {
				method: "GET",
				cache: "no-cache",
				headers: { Accept: "application/vnd.github+json" }
			});
			if (listRes.ok) {
				const list = await listRes.json();
				const firstRelease = Array.isArray(list) ? list.find((r) => r && !r.draft && r.tag_name) : null;
				if (firstRelease) {
					const built = buildFromRelease(firstRelease);
					if (built) return built;
				}
			}
			const tagsRes = await fetchFn(GITHUB_TAGS_API_URL, {
				method: "GET",
				cache: "no-cache",
				headers: { Accept: "application/vnd.github+json" }
			});
			if (tagsRes.ok) {
				const tags = await tagsRes.json();
				const latestTag = Array.isArray(tags) && tags[0]?.name ? tags[0].name.trim() : null;
				if (latestTag) {
					const latestVersionCode = extractVersionCodeFromText(latestTag, null, null);
					const hasUpdate = resolveHasUpdate(currentVersion, currentVersionCode, latestTag, latestVersionCode);
					return {
						status: hasUpdate ? "update-available" : "up-to-date",
						currentVersion,
						currentVersionCode,
						latestVersion: latestTag,
						latestVersionCode,
						releaseName: `Tag ${latestTag}`,
						releaseNotes: null,
						releaseUrl: GITHUB_RELEASES_PAGE_URL,
						publishedAt: null,
						apkAsset: null,
						isOfficialSource: true,
						hasUpdate,
						checkedAtMs: nowMs(),
						errorMessage: null
					};
				}
			}
			return {
				status: "no-release",
				currentVersion,
				currentVersionCode,
				latestVersion: null,
				latestVersionCode: null,
				releaseName: null,
				releaseNotes: null,
				releaseUrl: GITHUB_RELEASES_PAGE_URL,
				publishedAt: null,
				apkAsset: null,
				isOfficialSource: true,
				hasUpdate: false,
				checkedAtMs: nowMs(),
				errorMessage: null
			};
		}
		if (!res.ok) return {
			status: "error",
			currentVersion,
			currentVersionCode,
			latestVersion: null,
			latestVersionCode: null,
			releaseName: null,
			releaseNotes: null,
			releaseUrl: GITHUB_RELEASES_PAGE_URL,
			publishedAt: null,
			apkAsset: null,
			isOfficialSource: true,
			hasUpdate: false,
			checkedAtMs: nowMs(),
			errorMessage: `Gagal memeriksa rilis GitHub (HTTP ${res.status}).`
		};
		const built = buildFromRelease(await res.json());
		if (built) return built;
		return {
			status: "no-release",
			currentVersion,
			currentVersionCode,
			latestVersion: null,
			latestVersionCode: null,
			releaseName: null,
			releaseNotes: null,
			releaseUrl: GITHUB_RELEASES_PAGE_URL,
			publishedAt: null,
			apkAsset: null,
			isOfficialSource: true,
			hasUpdate: false,
			checkedAtMs: nowMs(),
			errorMessage: null
		};
	} catch (err) {
		return {
			status: "error",
			currentVersion,
			currentVersionCode,
			latestVersion: null,
			latestVersionCode: null,
			releaseName: null,
			releaseNotes: null,
			releaseUrl: GITHUB_RELEASES_PAGE_URL,
			publishedAt: null,
			apkAsset: null,
			isOfficialSource: true,
			hasUpdate: false,
			checkedAtMs: nowMs(),
			errorMessage: err instanceof Error && err.message ? `Gagal mengecek rilis GitHub (${err.message}).` : "Gagal mengecek rilis GitHub."
		};
	}
}
function mergeVersionWithWelcomeFallback(releaseResult, welcomeLatestVersion, currentVersion = releaseResult.currentVersion || "1.2.0", welcomeLatestVersionCode = null) {
	if (releaseResult.hasUpdate) return releaseResult;
	if (releaseResult.status === "up-to-date" && releaseResult.latestVersionCode !== null && (welcomeLatestVersionCode === null || welcomeLatestVersionCode <= releaseResult.currentVersionCode)) return releaseResult;
	if (welcomeLatestVersionCode !== null && Number.isInteger(welcomeLatestVersionCode) && welcomeLatestVersionCode > releaseResult.currentVersionCode) {
		const label = welcomeLatestVersion?.trim() || `build-${welcomeLatestVersionCode}`;
		return {
			...releaseResult,
			status: "update-available",
			latestVersion: label,
			latestVersionCode: welcomeLatestVersionCode,
			releaseName: `Update ${label}`,
			hasUpdate: true
		};
	}
	if (!welcomeLatestVersion || !welcomeLatestVersion.trim()) return releaseResult;
	if (!(compareReleaseVersions(currentVersion, welcomeLatestVersion) > 0)) return releaseResult;
	return {
		...releaseResult,
		status: "update-available",
		latestVersion: welcomeLatestVersion.trim(),
		releaseName: `Update ${welcomeLatestVersion.trim()}`,
		hasUpdate: true
	};
}
function buildDefaultWelcomeConfig() {
	return {
		enabled: true,
		version: "1.2.0",
		badge: "CUYARA CORE · PLATFORM OTOMASI WHATSAPP",
		title: "Selamat Datang di CUYARA Core",
		message: "CUYARA Core merupakan platform inti otomasi WhatsApp dengan isolasi penyimpanan mandiri, manajemen multi-bot, fitur otomatisasi, kecerdasan buatan Gemini, pengelolaan media, dan kontrol runtime dalam satu aplikasi Android.",
		imagePath: null,
		ctaLabel: "Cek Update",
		ctaUrl: GITHUB_RELEASES_PAGE_URL,
		latestAppVersion: null,
		latestAppVersionCode: null,
		source: "fallback"
	};
}
async function loadGitHubWelcomeConfig(options = {}) {
	const fallback = buildDefaultWelcomeConfig();
	const fetchFn = options.fetchImpl ?? (typeof fetch !== "undefined" ? fetch : void 0);
	if (!(options.isOnline ?? (() => typeof navigator !== "undefined" ? navigator.onLine !== false : true))() || !fetchFn) return fallback;
	try {
		const res = await fetchFn(GITHUB_WELCOME_CONFIG_URL, {
			method: "GET",
			cache: "no-cache"
		});
		if (!res.ok) return fallback;
		const raw = await res.json();
		if (!raw || typeof raw !== "object") return fallback;
		const resolvedImg = typeof raw.imagePath === "string" && raw.imagePath.trim() ? resolveMarkdownImageSrc(raw.imagePath.trim()) : null;
		const resolvedCtaUrl = typeof raw.ctaUrl === "string" && raw.ctaUrl.trim() ? resolveMarkdownHref(raw.ctaUrl.trim()) ?? fallback.ctaUrl : fallback.ctaUrl;
		const rawVc = Number(raw.latestAppVersionCode);
		return {
			enabled: raw.enabled !== false,
			version: typeof raw.version === "string" && raw.version.trim() ? raw.version.trim() : fallback.version,
			badge: typeof raw.badge === "string" && raw.badge.trim() ? raw.badge.trim() : fallback.badge,
			title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim() : fallback.title,
			message: typeof raw.message === "string" && raw.message.trim() ? raw.message.trim() : fallback.message,
			imagePath: resolvedImg,
			ctaLabel: typeof raw.ctaLabel === "string" && raw.ctaLabel.trim() ? raw.ctaLabel.trim() : fallback.ctaLabel,
			ctaUrl: resolvedCtaUrl,
			latestAppVersion: typeof raw.latestAppVersion === "string" && raw.latestAppVersion.trim() ? raw.latestAppVersion.trim() : null,
			latestAppVersionCode: Number.isInteger(rawVc) && rawVc > 0 ? rawVc : null,
			source: "github"
		};
	} catch {
		return fallback;
	}
}
function getWelcomeAppDismissalId(installed = getInstalledAppVersionInfo()) {
	return `${(installed.packageName || "com.cuyara.core").trim() || "com.cuyara.core"}#${(installed.versionName || "1.2.0").trim() || "1.2.0"}#${Number.isInteger(installed.versionCode) && installed.versionCode > 0 ? installed.versionCode : 3}`;
}
function hasDismissedWelcomeVersion(storage, versionOrAppId) {
	if (!storage || !versionOrAppId.trim()) return false;
	try {
		return storage.getItem(WELCOME_DISMISSED_STORAGE_KEY) === versionOrAppId.trim();
	} catch {
		return false;
	}
}
function markWelcomeVersionDismissed(storage, versionOrAppId) {
	if (!storage || !versionOrAppId.trim()) return;
	try {
		storage.setItem(WELCOME_DISMISSED_STORAGE_KEY, versionOrAppId.trim());
	} catch {}
}
function shouldShowWelcomePopup(storage, config, installed = getInstalledAppVersionInfo()) {
	if (!config.enabled) return false;
	return !hasDismissedWelcomeVersion(storage, getWelcomeAppDismissalId(installed));
}
function dismissWelcomePopupForCurrentAppVersion(storage, installed = getInstalledAppVersionInfo()) {
	const dismissalId = getWelcomeAppDismissalId(installed);
	markWelcomeVersionDismissed(storage, dismissalId);
	return dismissalId;
}
var UPDATE_SNOOZED_STORAGE_KEY = "cuyara_core_update_snoozed_release_v1";
function buildReleaseSnoozeId(result) {
	return `${(result.latestVersion ?? "").trim()}#${result.latestVersionCode ?? 0}`;
}
function isReleaseSnoozed(storage, result) {
	if (!storage || !result) return false;
	const key = buildReleaseSnoozeId(result);
	if (key === "#0") return false;
	try {
		return storage.getItem(UPDATE_SNOOZED_STORAGE_KEY) === key;
	} catch {
		return false;
	}
}
function markReleaseSnoozed(storage, result) {
	if (!storage || !result) return;
	const key = buildReleaseSnoozeId(result);
	if (key === "#0") return;
	try {
		storage.setItem(UPDATE_SNOOZED_STORAGE_KEY, key);
	} catch {}
}
// src/core/timeFormat.ts
var INDONESIAN_DAYS = [
	"Minggu",
	"Senin",
	"Selasa",
	"Rabu",
	"Kamis",
	"Jumat",
	"Sabtu"
];
var INDONESIAN_MONTHS = [
	"Januari",
	"Februari",
	"Maret",
	"April",
	"Mei",
	"Juni",
	"Juli",
	"Agustus",
	"September",
	"Oktober",
	"November",
	"Desember"
];
var SHORT_WEEKDAY_TO_INDEX = {
	Sun: 0,
	Mon: 1,
	Tue: 2,
	Wed: 3,
	Thu: 4,
	Fri: 5,
	Sat: 6
};
var PAD2 = (n) => String(Math.trunc(Math.abs(n))).padStart(2, "0");
/**
* Parses a timestamp value (epoch ms, epoch seconds, Date, ISO string, or protobuf/Baileys Long)
* into finite epoch milliseconds. Returns `null` for empty or invalid values.
*/
function parseTimestampMs(input) {
	if (input === null || input === void 0 || input === "") return null;
	if (input instanceof Date) {
		const ms = input.getTime();
		return Number.isFinite(ms) ? Math.trunc(ms) : null;
	}
	if (typeof input === "number") {
		if (!Number.isFinite(input) || input <= 0) return null;
		return input < 1e12 ? Math.round(input * 1e3) : Math.round(input);
	}
	if (typeof input === "bigint") {
		const num = Number(input);
		if (!Number.isFinite(num) || num <= 0) return null;
		return num < 1e12 ? Math.round(num * 1e3) : Math.round(num);
	}
	if (typeof input === "object") {
		const obj = input;
		if (typeof obj.toNumber === "function") try {
			return parseTimestampMs(obj.toNumber());
		} catch {
			return null;
		}
		if (typeof obj.low === "number" && typeof obj.high === "number") return parseTimestampMs((obj.high >>> 0) * 4294967296 + (obj.low >>> 0));
		return null;
	}
	if (typeof input === "string") {
		const trimmed = input.trim();
		if (!trimmed) return null;
		if (/^\d+(?:\.\d+)?$/.test(trimmed)) return parseTimestampMs(Number(trimmed));
		const parsed = Date.parse(trimmed);
		return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : null;
	}
	return null;
}
function getLocalDateParts(date, timeZone) {
	if (timeZone && timeZone.trim()) try {
		const parts = new Intl.DateTimeFormat("en-US", {
			timeZone: timeZone.trim(),
			year: "numeric",
			month: "numeric",
			day: "numeric",
			weekday: "short",
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit",
			hourCycle: "h23"
		}).formatToParts(date);
		const map = /* @__PURE__ */ new Map();
		for (const p of parts) if (p.type !== "literal") map.set(p.type, p.value);
		const year = Number(map.get("year"));
		const month = Number(map.get("month"));
		const day = Number(map.get("day"));
		const hourRaw = Number(map.get("hour"));
		const hour = hourRaw === 24 ? 0 : hourRaw;
		const minute = Number(map.get("minute"));
		const second = Number(map.get("second"));
		const weekdayIndex = SHORT_WEEKDAY_TO_INDEX[map.get("weekday") ?? ""];
		if (Number.isFinite(year) && Number.isFinite(month) && month >= 1 && month <= 12 && Number.isFinite(day) && Number.isFinite(hour) && Number.isFinite(minute) && Number.isFinite(second) && typeof weekdayIndex === "number") return {
			year,
			monthIndex: month - 1,
			day,
			weekdayIndex,
			hour,
			minute,
			second
		};
	} catch {}
	return {
		year: date.getFullYear(),
		monthIndex: date.getMonth(),
		day: date.getDate(),
		weekdayIndex: date.getDay(),
		hour: date.getHours(),
		minute: date.getMinutes(),
		second: date.getSeconds()
	};
}
/**
* Formats a timestamp in device local timezone using readable Indonesian 24h style:
* `15:15:31, Minggu, 6 Desember 2026`.
* Never uses hardcoded Asia/Jakarta or UTC+7 unless explicitly passed via `options.timeZone`.
*/
function formatIndonesianDateTime(input, options) {
	const fallback = options?.fallback ?? "Waktu tidak tersedia";
	const ms = parseTimestampMs(input);
	if (ms === null) return fallback;
	const date = new Date(ms);
	if (Number.isNaN(date.getTime())) return fallback;
	const parts = getLocalDateParts(date, options?.timeZone);
	const dayName = INDONESIAN_DAYS[parts.weekdayIndex] ?? "Minggu";
	const monthName = INDONESIAN_MONTHS[parts.monthIndex] ?? "Januari";
	return `${options?.includeSeconds !== false ? `${PAD2(parts.hour)}:${PAD2(parts.minute)}:${PAD2(parts.second)}` : `${PAD2(parts.hour)}:${PAD2(parts.minute)}`}, ${dayName}, ${parts.day} ${monthName} ${parts.year}`;
}
function formatIndonesianTimeOnly(input, options) {
	const fallback = options?.fallback ?? "--:--:--";
	const ms = parseTimestampMs(input);
	if (ms === null) return fallback;
	const date = new Date(ms);
	if (Number.isNaN(date.getTime())) return fallback;
	const parts = getLocalDateParts(date, options?.timeZone);
	if (options?.includeSeconds === false) return `${PAD2(parts.hour)}:${PAD2(parts.minute)}`;
	return `${PAD2(parts.hour)}:${PAD2(parts.minute)}:${PAD2(parts.second)}`;
}
function getLocalTimezoneLabel(input, timeZone) {
	const ms = parseTimestampMs(input) ?? Date.now();
	const date = new Date(ms);
	if (Number.isNaN(date.getTime())) return "Lokal";
	try {
		const tzPart = new Intl.DateTimeFormat("en-US", {
			...timeZone ? { timeZone } : {},
			timeZoneName: "short"
		}).formatToParts(date).find((p) => p.type === "timeZoneName")?.value;
		if (tzPart && tzPart.trim()) {
			const clean = tzPart.trim();
			if (clean === "GMT+7") return "WIB";
			if (clean === "GMT+8") return "WITA";
			if (clean === "GMT+9") return "WIT";
			return clean;
		}
	} catch {}
	const offsetMin = -date.getTimezoneOffset();
	if (offsetMin === 420) return "WIB";
	if (offsetMin === 480) return "WITA";
	if (offsetMin === 540) return "WIT";
	if (offsetMin === 0) return "UTC";
	const sign = offsetMin >= 0 ? "+" : "-";
	const absMin = Math.abs(offsetMin);
	const hh = Math.floor(absMin / 60);
	const mm = absMin % 60;
	return mm > 0 ? `UTC${sign}${hh}:${PAD2(mm)}` : `UTC${sign}${hh}`;
}
function formatIndonesianDateTimeWithZone(input, options) {
	const base = formatIndonesianDateTime(input, options);
	if (base === (options?.fallback ?? "Waktu tidak tersedia")) return base;
	const zone = getLocalTimezoneLabel(input, options?.timeZone);
	return zone ? `${base} (${zone})` : base;
}
function formatLocalIsoDateSlug(input = Date.now()) {
	const ms = parseTimestampMs(input) ?? Date.now();
	const d = new Date(ms);
	return `${d.getFullYear()}-${PAD2(d.getMonth() + 1)}-${PAD2(d.getDate())}`;
}
// src/components/BotDashboardView.tsx
var BotDashboardView = ({ info, infoHydrated = true, config, logs, busy, backendReachable = true, wsConnected = false, localRuntimeStatus = null, systemMonitor = null, analyticsSnapshot = null, pluginSnapshot = null, pluginRegistryState = null, onRetryPluginRegistry, preferences = DEFAULT_CORE_PREFERENCES, onChangeExperienceMode, onOpenTechnicalDrawer, onOpenSystemControlTab, onRestartLocalRuntime, onStart, onStop, onReconnect, pairingSuccessNotice = null, onDismissPairingSuccessNotice, releaseStatus = null, reliabilityStatus = null, onOpenBackgroundSetup, onNavigate }) => {
	const prefersReducedMotion = useReducedMotion();
	const lang = config.language;
	const isId = lang === "id";
	const copy = UI_COPY[lang];
	const installedInfo = import_react.useMemo(() => getInstalledAppVersionInfo(), []);
	const isPrerelease = isPreReleaseVersion(installedInfo.versionName);
	const releaseChannel = getReleaseChannelLabel(installedInfo.versionName);
	const [nowMs, setNowMs] = import_react.useState(() => Date.now());
	const [opsSummary, setOpsSummary] = import_react.useState(null);
	const [recoveringOps, setRecoveringOps] = import_react.useState(false);
	const [opsFeedback, setOpsFeedback] = import_react.useState(null);
	const [readinessData, setReadinessData] = import_react.useState({
		forwarder: null,
		payments: null,
		ai: null,
		reminders: null,
		vault: null
	});
	const refreshOpsSummary = import_react.useCallback(async () => {
		if (info.isMock || !backendReachable) return;
		try {
			const next = await controlApiClient.getSystemOpsSummary();
			setOpsSummary(next);
		} catch {}
	}, [info.isMock, backendReachable]);
	import_react.useEffect(() => {
		if (info.isMock || !backendReachable) return;
		let active = true;
		const controller = new AbortController();
		const signalInit = { signal: controller.signal };
		Promise.all([
			controlApiClient.getPrivateForwarder(signalInit).catch(() => null),
			controlApiClient.getPaymentSettings(signalInit).catch(() => null),
			controlApiClient.getAiSettings(signalInit).catch(() => null),
			controlApiClient.getPersonalReminders(signalInit).catch(() => null),
			controlApiClient.getPersonalVault(void 0, signalInit).catch(() => null),
			controlApiClient.getSystemOpsSummary(signalInit).catch(() => null)
		]).then(([forwarder, payments, ai, reminders, vault, ops]) => {
			if (!active || controller.signal.aborted) return;
			setReadinessData({
				forwarder,
				payments,
				ai,
				reminders,
				vault
			});
			if (ops) setOpsSummary(ops);
		});
		return () => {
			active = false;
			const err = /* @__PURE__ */ new Error("BotDashboardView unmounted");
			err.name = "AbortError";
			controller.abort(err);
		};
	}, [
		info.isMock,
		info.botId,
		backendReachable
	]);
	import_react.useEffect(() => {
		if (info.connectionState !== "CONNECTED" || !info.uptimeMs) return;
		let timer = null;
		const syncTick = () => setNowMs(Date.now());
		const startIfVisible = () => {
			if (timer !== null) {
				window.clearInterval(timer);
				timer = null;
			}
			if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
			syncTick();
			timer = window.setInterval(syncTick, 1e3);
		};
		startIfVisible();
		const onVisibilityChange = () => startIfVisible();
		if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisibilityChange);
		return () => {
			if (timer !== null) window.clearInterval(timer);
			if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisibilityChange);
		};
	}, [
		info.connectionState,
		info.uptimeMs,
		info.lastUpdatedAtMs
	]);
	const liveUptimeMs = info.connectionState === "CONNECTED" && info.uptimeMs ? info.uptimeMs + Math.max(0, nowMs - info.lastUpdatedAtMs) : 0;
	const isRunning = info.connectionState === "CONNECTED" || info.connectionState === "CONNECTING" || info.connectionState === "QR_REQUIRED" || info.connectionState === "PAIRING_CODE_REQUIRED" || info.connectionState === "RECONNECTING" || info.connectionState === "NETWORK_OFFLINE" || info.unifiedConnectionState === "SESSION_RESTORING";
	const activeBotLabel = info.botLabel || "Bot Utama";
	const botOperational = Boolean(info.botOperational ?? (info.connectionState === "CONNECTED" && info.messageListenerAttached !== false));
	const hostStateUpper = String(localRuntimeStatus?.state ?? "").toUpperCase();
	const runtimeLifecycleLabel = info.isMock ? "MOCK_PREVIEW" : !backendReachable ? hostStateUpper === "RESTARTING" || hostStateUpper === "STARTING" || hostStateUpper === "ERROR" ? hostStateUpper : "OFFLINE" : "RUNTIME READY";
	const botOperationalLabel = info.connectionState === "CONNECTED" ? botOperational ? "BOT OPERATIONAL" : "LISTENER SYNCING" : info.connectionState;
	const maskedConnectedPhone = info.connectedPhone ? formatPhoneWithSensor(info.connectedPhone, config.sensorNomor) : copy.dashboard.notConnected;
	const powerThermal = info.powerThermal;
	const activeBatteryMode = powerThermal?.batteryMode ?? config.batteryMode ?? "BALANCED";
	const thermalState = powerThermal?.thermalState ?? "NORMAL";
	const plugins = pluginSnapshot?.plugins ?? [];
	const enabledPluginsCount = plugins.filter((p) => p.enabled).length;
	const erroredPlugins = plugins.filter((p) => Boolean(p.lastError));
	const hasSavedSession = hasPersistedBotSession(info);
	const authSessionDisplay = resolveAuthSessionDisplay({
		info,
		hydrated: infoHydrated,
		language: lang
	});
	const safeStats = info?.stats ?? {
		storiesRead: 0,
		storiesLiked: 0,
		mediaDownloaded: 0,
		viewOnceCaptured: 0,
		callsRejected: 0,
		groupKicks: 0,
		storiesPosted: 0,
		messagesIn: 0,
		messagesOut: 0
	};
	const safeEmojis = Array.isArray(config?.emojis) ? config.emojis : [];
	const safeBlackList = Array.isArray(config?.blackList) ? config.blackList : [];
	const safeWhiteList = Array.isArray(config?.whiteList) ? config.whiteList : [];
	const safeLogs = Array.isArray(logs) ? logs : [];
	const intentionalStop = isIntentionalBotStop(info);
	const showDisconnectNotice = shouldShowDisconnectAlertBanner({
		info,
		notifyDisconnect: preferences.notifyDisconnect,
		hasSavedSession
	});
	const showPluginErrorNotice = preferences.notifyPluginError && erroredPlugins.length > 0;
	const cardPadding = preferences.compactDensity ? "p-4 sm:p-5" : "p-6 sm:p-7";
	const recentLogs = safeLogs.slice(0, 6);
	const featureSummary = [
		{
			label: "Auto Read Status",
			active: config.autoReadStatus
		},
		{
			label: "Auto Like Status",
			active: config.autoLikeStatus
		},
		{
			label: "Download Media Status",
			active: config.downloadMediaStatus
		},
		{
			label: "Sensor Nomor",
			active: config.sensorNomor
		},
		{
			label: "Anti-Telpon",
			active: config.antiTelpon
		},
		{
			label: "Auto Kick Story Grup",
			active: config.autoKickStory
		},
		{
			label: "View Once",
			active: config.viewOnce
		},
		{
			label: "Anti-Delete Pesan",
			active: Boolean(config.antiDeleteMessage ?? true)
		},
		{
			label: "Anti-Edit Pesan",
			active: Boolean(config.antiEditMessage ?? true)
		}
	];
	const guidedStep = (() => {
		if (!backendReachable && !info.isMock) return {
			tone: "error",
			stepLabel: isId ? "Langkah Pemulihan" : "Recovery Step",
			title: isId ? "Runtime Node.js lokal belum siap" : "Local Node.js runtime is not ready",
			desc: isId ? "Tunggu beberapa detik atau buka Pusat Pemulihan / restart runtime lokal agar bot bisa terhubung." : "Wait a moment or open the Recovery Center / restart the local runtime.",
			actionLabel: onRestartLocalRuntime ? isId ? "Restart Runtime Lokal" : "Restart Local Runtime" : isId ? "Buka Pusat Pemulihan" : "Open Recovery Center",
			onAction: onRestartLocalRuntime ?? (() => onOpenSystemControlTab?.("recovery"))
		};
		if (!infoHydrated && !info.isMock) return {
			tone: "emerald",
			stepLabel: isId ? "Sinkronisasi Status" : "Syncing State",
			title: isId ? "Memeriksa status sesi WhatsApp…" : "Checking WhatsApp session status…",
			desc: isId ? "Membaca status koneksi dan penyimpanan auth session dari runtime lokal." : "Reading connection and auth session state from the local runtime.",
			actionLabel: isId ? "Muat Ulang Status" : "Refresh Status",
			onAction: onReconnect
		};
		if (!hasSavedSession || info.connectionState === "LOGGED_OUT") return {
			tone: "warning",
			stepLabel: isId ? "Langkah 1 · Tautkan Akun" : "Step 1 · Link Account",
			title: isId ? "Hubungkan Nomor WhatsApp Anda" : "Link Your WhatsApp Number",
			desc: isId ? "Pindai QR Code atau gunakan Pairing Code agar CUYARA Core dapat membaca status, membalas chat, dan menjalankan fitur otomatis." : "Scan a QR Code or use a Pairing Code to start automating WhatsApp.",
			actionLabel: isId ? "Buka Pairing Sekarang" : "Open Pairing Now",
			onAction: () => onNavigate("pairing")
		};
		if (reliabilityStatus?.isNativeAndroid && !reliabilityStatus.allRequiredReady && onOpenBackgroundSetup) return {
			tone: "warning",
			stepLabel: isId ? "Langkah 2 · Stabilitas 24 Jam" : "Step 2 · 24/7 Reliability",
			title: isId ? "Lengkapi Izin Latar Belakang Android" : "Complete Android Background Permissions",
			desc: isId ? "Agar bot tidak dimatikan oleh sistem Android saat layar terkunci, aktifkan seluruh izin wajib." : "Enable required Android background permissions so automation stays alive.",
			actionLabel: isId ? "Atur Izin Latar" : "Configure Permissions",
			onAction: onOpenBackgroundSetup
		};
		if (info.connectionState === "NETWORK_OFFLINE") return {
			tone: "warning",
			stepLabel: isId ? "Menunggu Koneksi Internet" : "Waiting for Internet",
			title: isId ? "Jaringan terputus — Sesi WhatsApp tersimpan aman" : "Network offline — WhatsApp session saved safely",
			desc: isId ? "Bot akan otomatis terhubung kembali begitu internet aktif tanpa perlu pairing ulang atau menekan Start Bot." : "The bot will reconnect automatically once internet returns — no re-pairing or manual Start needed.",
			actionLabel: isId ? "Cek Jaringan & Sambung" : "Probe & Reconnect",
			onAction: onReconnect
		};
		if (info.unifiedConnectionState === "SESSION_RESTORING" || info.connectionState === "RECONNECTING" || info.connectionState === "CONNECTING") {
			const restoringSession = info.unifiedConnectionState === "SESSION_RESTORING";
			return {
				tone: "emerald",
				stepLabel: isId ? "Pemulihan Otomatis" : "Automatic Recovery",
				title: restoringSession ? isId ? "Memulihkan sesi WhatsApp tersimpan…" : "Restoring saved WhatsApp session…" : isId ? "Bot sedang menyambung ulang ke WhatsApp…" : "Bot is auto-reconnecting to WhatsApp…",
				desc: isId ? "Kredensial sesi valid dan tetap terlindungi. Bot akan otomatis operasional dalam beberapa detik." : "Your auth session is valid and protected. The bot will become operational automatically.",
				actionLabel: isId ? "Reconnect Sekarang" : "Reconnect Now",
				onAction: onReconnect
			};
		}
		if (info.connectionState !== "CONNECTED") return {
			tone: "emerald",
			stepLabel: isId ? "Langkah Berikutnya" : "Next Step",
			title: isId ? "Sesi Tersimpan — Siap Dijalankan" : "Session Saved — Ready to Start",
			desc: isId ? "Klik Start Bot untuk mengaktifkan koneksi WhatsApp, atau atur fitur auto-read dan auto-reply terlebih dahulu." : "Tap Start Bot to connect WhatsApp, or customize automation rules first.",
			actionLabel: isId ? "Start Bot Sekarang" : "Start Bot Now",
			onAction: onStart
		};
		return {
			tone: "emerald",
			stepLabel: isId ? "Semua Sistem Operasional" : "All Systems Operational",
			title: isId ? "CUYARA Core berjalan aktif & stabil" : "CUYARA Core is running actively & stably",
			desc: isId ? "Pantau aktivitas nyata, pasang plugin OpenPluginHost, atau buat cadangan terenkripsi kapan saja." : "Monitor live activity, manage OpenPluginHost plugins, or create encrypted backups anytime.",
			actionLabel: isId ? "Kelola Fitur & Perintah" : "Configure Features",
			onAction: () => onNavigate("features")
		};
	})();
	const fadeUp = (delay = 0) => prefersReducedMotion ? {} : {
		initial: {
			opacity: 0,
			y: 10
		},
		animate: {
			opacity: 1,
			y: 0
		},
		transition: {
			duration: .24,
			delay,
			ease: [
				.16,
				1,
				.3,
				1
			]
		}
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "min-w-0 w-full space-y-6",
		children: [
			(showDisconnectNotice || showPluginErrorNotice) && /* @__PURE__ */ import_jsx_runtime.jsxs(motion.section, {
				...fadeUp(0),
				className: "space-y-2.5",
				children: [showDisconnectNotice && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: `flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${info.connectionState === "NETWORK_OFFLINE" || info.connectionState === "RECONNECTING" ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10" : "border-[#F59E0B]/45 bg-[#F59E0B]/10"}`,
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-start gap-2.5 min-w-0",
						children: [info.connectionState === "NETWORK_OFFLINE" ? /* @__PURE__ */ import_jsx_runtime.jsx(WifiOff, { className: "h-4 w-4 shrink-0 text-[#92400E] dark:text-[#FBBF24] mt-0.5" }) : /* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: `h-4 w-4 shrink-0 mt-0.5 ${info.connectionState === "RECONNECTING" ? "text-[var(--md-primary)]" : "text-[#92400E] dark:text-[#FBBF24]"}` }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: `font-semibold ${info.connectionState === "RECONNECTING" ? "text-[var(--md-primary)]" : "text-[#92400E] dark:text-[#FBBF24]"}`,
								children: info.connectionState === "NETWORK_OFFLINE" ? isId ? "Internet terputus — sesi auth tersimpan aman" : "Internet offline — auth session preserved" : info.connectionState === "RECONNECTING" ? isId ? "Koneksi WhatsApp sedang menyambung ulang otomatis" : "WhatsApp auto-reconnecting" : isId ? "Koneksi WhatsApp terputus" : `WhatsApp connection ${info.connectionState.toLowerCase()}`
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[var(--md-on-surface)]",
								children: info.connectionState === "NETWORK_OFFLINE" ? isId ? "Bot otomatis tersambung kembali saat internet aktif tanpa perlu pairing ulang." : "Bot will reconnect automatically when internet returns without re-pairing." : info.lastReconnectReason || info.lastError || (isId ? "Sesi tetap tersimpan. Gunakan Reconnect atau buka Pusat Pemulihan jika terputus berulang." : "Session preserved. Use Reconnect or inspect Recovery Center.")
							})]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							disabled: busy,
							onClick: onReconnect,
							className: "rounded-lg bg-[var(--md-primary-container)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45",
							children: copy.controls.reconnect
						}), onOpenSystemControlTab && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => onOpenSystemControlTab("recovery"),
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 font-medium text-[var(--md-primary)] hover:border-[var(--md-primary)]/50",
							children: isId ? "Pusat Pemulihan" : "Recovery Center"
						})]
					})]
				}), showPluginErrorNotice && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-4 py-3 text-xs",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-start gap-2.5 min-w-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleX, { className: "h-4 w-4 shrink-0 text-[#9F1239] dark:text-[#FB7185] mt-0.5" }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-semibold text-[#9F1239] dark:text-[#FB7185]",
								children: [
									erroredPlugins.length,
									" ",
									isId ? "plugin mengalami error terisolasi" : "plugin error(s) isolated"
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "text-[var(--md-on-surface)] truncate",
								children: [
									erroredPlugins[0]?.name,
									": ",
									erroredPlugins[0]?.lastError
								]
							})]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => onNavigate("plugins-ecosystem"),
							className: "rounded-lg border border-[#F43F5E]/45 bg-[var(--md-surface-dim)] px-3 py-1.5 font-semibold text-[#9F1239] dark:text-[#FB7185] hover:bg-[var(--md-surface-container-high)]",
							children: isId ? "Buka Plugin Host" : "Open Plugin Host"
						}), onOpenTechnicalDrawer && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => onOpenTechnicalDrawer("plugins"),
							className: "rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 font-medium text-[var(--md-primary)]",
							children: isId ? "Detail Error" : "Inspect"
						})]
					})]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs(motion.section, {
				...fadeUp(0),
				className: "relative overflow-hidden rounded-[28px] lg-surface-elevated",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						"aria-hidden": "true",
						className: "pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full blur-3xl transition-opacity duration-150",
						style: {
							backgroundColor: "var(--md-ambient-a)",
							opacity: "var(--md-ambient-scale, 1)"
						}
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						"aria-hidden": "true",
						className: "pointer-events-none absolute -left-28 -bottom-28 h-72 w-72 rounded-full blur-3xl transition-opacity duration-150",
						style: {
							backgroundColor: "var(--md-ambient-b)",
							opacity: "var(--md-ambient-scale, 1)"
						}
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "relative grid grid-cols-1 items-stretch lg:grid-cols-12",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: `flex flex-col justify-between gap-5 ${cardPadding} lg:col-span-7`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-4",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "flex flex-wrap items-start justify-between gap-3",
										children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center gap-3 min-w-0",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(AppMark, {
												size: 42,
												glow: true,
												pulseActive: isRunning,
												pulseTone: info.connectionState === "CONNECTED" && !info.isMock ? "success" : "warning"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "min-w-0",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "flex flex-wrap items-center gap-2 text-xs text-[var(--md-on-surface-variant)]",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "font-display font-semibold tracking-tight text-[var(--md-primary)]",
															children: copy.appTitle
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															"aria-hidden": "true",
															children: "·"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "text-[var(--md-on-surface-variant)]",
															children: installedInfo.packageName
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															"aria-hidden": "true",
															children: "·"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "tabular-nums text-[var(--md-on-surface)]",
															children: formatInstalledVersionLabel(installedInfo)
														}),
														isPrerelease && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															"aria-hidden": "true",
															children: "·"
														}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
															className: "font-medium text-[#92400E] dark:text-[#FBBF24]",
															children: releaseChannel
														})] }),
														/* @__PURE__ */ import_jsx_runtime.jsx("span", {
															"aria-hidden": "true",
															children: "·"
														}),
														/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
															className: "font-medium text-[var(--md-primary)]",
															children: [
																activeBotLabel,
																" (",
																botOperationalLabel,
																")"
															]
														})
													]
												}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
													className: "mt-0.5 text-xs text-[var(--md-on-surface-muted)]",
													children: copy.appSubtitle
												})]
											})]
										})
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "space-y-1.5 max-w-2xl",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
											className: "font-display text-2xl font-bold tracking-tight text-[var(--md-on-surface)] sm:text-3xl [text-wrap:balance]",
											children: copy.dashboard.heroTitle
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-sm leading-relaxed text-[var(--md-on-surface-variant)]",
											children: copy.dashboard.heroDesc
										})]
									}),
									preferences.experienceMode === "BEGINNER" ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: `rounded-[20px] p-4 flex flex-wrap items-center justify-between gap-3 ${guidedStep.tone === "error" ? "bg-[#F43F5E]/12" : guidedStep.tone === "warning" ? "bg-[#F59E0B]/12" : "bg-[var(--md-secondary-container)]/65"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-start gap-3 min-w-0 flex-1",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Compass, {
												className: `h-5 w-5 shrink-0 mt-0.5 ${guidedStep.tone === "error" ? "text-[#9F1239] dark:text-[#FB7185]" : guidedStep.tone === "warning" ? "text-[#92400E] dark:text-[#FBBF24]" : "text-[var(--md-primary)]"}`,
												"aria-hidden": "true"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "min-w-0 space-y-0.5",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: `text-xs font-medium ${guidedStep.tone === "error" ? "text-[#9F1239] dark:text-[#FB7185]" : guidedStep.tone === "warning" ? "text-[#92400E] dark:text-[#FBBF24]" : "text-[var(--md-primary)]"}`,
														children: guidedStep.stepLabel
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-sm font-semibold text-[var(--md-on-surface)]",
														children: guidedStep.title
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
														children: guidedStep.desc
													})
												]
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											disabled: busy,
											onClick: guidedStep.onAction,
											className: "cuyara-btn-interactive inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--md-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--md-on-primary)] hover:brightness-105 disabled:opacity-45",
											children: /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: guidedStep.actionLabel })
										})]
									}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-[20px] bg-[var(--md-surface-dim)]/65 p-4 space-y-3 text-xs",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex flex-wrap items-center justify-between gap-2",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-xs font-semibold text-[var(--md-primary)]",
												children: isId ? "Telemetri teknis" : "Technical telemetry"
											}), onOpenTechnicalDrawer && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
												className: "flex flex-wrap items-center gap-1.5 font-mono text-[11px]",
												children: [
													"runtime",
													"whatsapp",
													"plugins",
													"bridge"
												].map((tabKey) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: () => onOpenTechnicalDrawer(tabKey),
													className: "rounded-full bg-[var(--md-surface-container-high)]/85 px-2.5 py-0.5 text-[var(--md-on-surface-variant)] hover:bg-[var(--md-secondary-container)] hover:text-[var(--md-on-secondary-container)]",
													children: tabKey
												}, tabKey))
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono text-[11px]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "rounded-[14px] bg-[var(--md-surface-container)]/75 px-3 py-2",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-[11px] font-sans text-[var(--md-on-surface-variant)]",
														children: "Node RSS / Heap"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "mt-0.5 font-semibold text-[var(--md-on-surface)] tabular-nums",
														children: systemMonitor ? `${systemMonitor.memoryRssMb}/${systemMonitor.heapUsedMb} MB` : "--"
													})]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "rounded-[14px] bg-[var(--md-surface-container)]/75 px-3 py-2",
													children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
														className: "flex items-center justify-between gap-1",
														children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
															className: "text-[11px] font-sans text-[var(--md-on-surface-variant)]",
															children: "OpenPluginHost"
														}), pluginRegistryState?.status === "ERROR" && onRetryPluginRegistry ? /* @__PURE__ */ import_jsx_runtime.jsx("button", {
															type: "button",
															onClick: onRetryPluginRegistry,
															className: "text-[11px] text-[var(--md-primary)] underline hover:text-[var(--md-on-primary-container)]",
															children: isId ? "Coba lagi" : "Retry"
														}) : null]
													}), pluginRegistryState?.status === "ERROR" && !pluginSnapshot ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "mt-0.5 font-semibold text-[#9F1239] dark:text-[#FB7185] truncate",
														title: pluginRegistryState.errorMessage || void 0,
														children: isId ? "Gagal dimuat" : "Load error"
													}) : !pluginSnapshot && !info.isMock && (pluginRegistryState?.status === "LOADING" || pluginRegistryState?.status === "IDLE") ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "mt-0.5 font-semibold text-[#92400E] dark:text-[#FBBF24]",
														children: isId ? "Memuat..." : "Loading..."
													}) : /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
														className: `mt-0.5 font-semibold tabular-nums ${pluginRegistryState?.status === "ERROR" ? "text-[#92400E] dark:text-[#FBBF24]" : "text-[var(--md-primary)]"}`,
														title: pluginRegistryState?.status === "ERROR" ? pluginRegistryState.errorMessage || void 0 : void 0,
														children: [
															enabledPluginsCount,
															"/",
															plugins.length,
															" on",
															erroredPlugins.length > 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
																className: "text-[#9F1239] dark:text-[#FB7185]",
																children: [
																	" · ",
																	erroredPlugins.length,
																	" err"
																]
															}) : null,
															pluginRegistryState?.status === "ERROR" ? /* @__PURE__ */ import_jsx_runtime.jsx("span", {
																className: "text-[#9F1239] dark:text-[#FB7185]",
																children: " · stale"
															}) : null
														]
													})]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "rounded-[14px] bg-[var(--md-surface-container)]/75 px-3 py-2",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-[11px] font-sans text-[var(--md-on-surface-variant)]",
														children: "Total Observed"
													}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "mt-0.5 font-semibold text-[var(--md-primary)] tabular-nums",
														children: analyticsSnapshot ? `${analyticsSnapshot.messagesIn}in/${analyticsSnapshot.storiesRead}st` : `${safeStats.messagesIn ?? 0}in/${safeStats.storiesRead}st`
													})]
												}),
												/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "rounded-[14px] bg-[var(--md-surface-container)]/75 px-3 py-2",
													children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-[11px] font-sans text-[var(--md-on-surface-variant)]",
														children: "WS / Reconnect"
													}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
														className: "mt-0.5 font-semibold text-[var(--md-on-surface)] tabular-nums",
														children: [
															wsConnected ? "WS ON" : "POLL",
															" · ",
															info.reconnectAttempts ?? 0,
															"x"
														]
													})]
												})
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded-[18px] bg-[var(--md-surface-dim)]/65 px-3.5 py-2.5",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-[11px] font-medium text-[var(--md-on-surface-variant)]",
														children: lang === "id" ? "Runtime Node.js" : "Node.js Runtime"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: `mt-0.5 text-xs font-semibold tabular-nums ${info.isMock ? "text-[#92400E] dark:text-[#FBBF24]" : backendReachable ? "text-[#065F46] dark:text-[#34D399]" : hostStateUpper === "RESTARTING" || hostStateUpper === "STARTING" ? "text-[#92400E] dark:text-[#FBBF24]" : "text-[#9F1239] dark:text-[#FB7185]"}`,
														children: info.isMock ? "Mock Preview" : backendReachable ? `${runtimeLifecycleLabel} · ${wsConnected ? "WS Live" : "Polling"}` : runtimeLifecycleLabel
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
														className: "mt-0.5 truncate text-[11px] text-[var(--md-on-surface-muted)] tabular-nums",
														children: [
															"WA: ",
															info.connectionState,
															localRuntimeStatus?.instanceId ? ` · ${localRuntimeStatus.instanceId.slice(-8)}` : localRuntimeStatus?.state ? ` · Host ${localRuntimeStatus.state}` : ""
														]
													})
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												onClick: onOpenBackgroundSetup,
												className: "rounded-[18px] bg-[var(--md-surface-dim)]/65 px-3.5 py-2.5 text-left hover:bg-[var(--md-surface-container-high)]/75 transition-colors",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-[11px] font-medium text-[var(--md-on-surface-variant)]",
														children: lang === "id" ? "Izin Latar" : "Background Guard"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: `mt-0.5 text-xs font-semibold tabular-nums ${reliabilityStatus?.allRequiredReady ? "text-[#065F46] dark:text-[#34D399]" : "text-[#92400E] dark:text-[#FBBF24]"}`,
														children: reliabilityStatus?.allRequiredReady ? lang === "id" ? "Siap (3/3 Wajib)" : "Ready (3/3 Required)" : lang === "id" ? "Perlu Konfigurasi" : "Setup Required"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "mt-0.5 truncate text-[11px] text-[var(--md-on-surface-muted)]",
														children: lang === "id" ? "Ketuk untuk cek izin" : "Tap to inspect"
													})
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												onClick: () => onNavigate("system-control"),
												className: "rounded-[18px] bg-[var(--md-surface-dim)]/65 px-3.5 py-2.5 text-left hover:bg-[var(--md-surface-container-high)]/75 transition-colors",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "text-[11px] font-medium text-[var(--md-on-surface-variant)]",
														children: lang === "id" ? "Daya & Termal" : "Power & Thermal"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
														className: `mt-0.5 text-xs font-semibold tabular-nums ${thermalState === "CRITICAL" || thermalState === "HIGH" ? "text-[#9F1239] dark:text-[#FB7185]" : thermalState === "MODERATE" ? "text-[#92400E] dark:text-[#FBBF24]" : "text-[#065F46] dark:text-[#34D399]"}`,
														children: [
															activeBatteryMode,
															" · ",
															thermalState
														]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("p", {
														className: "mt-0.5 truncate font-mono text-[11px] text-[var(--md-on-surface-muted)]",
														children: powerThermal?.lastTemperatureC !== null && powerThermal?.lastTemperatureC !== void 0 ? `${powerThermal.lastTemperatureC}°C${powerThermal.lastBatteryPercent !== null ? ` · Bat ${powerThermal.lastBatteryPercent}%` : ""}` : `Tick ${Math.round((powerThermal?.schedulerIntervalMs ?? 15e3) / 1e3)}s`
													})
												]
											})
										]
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center gap-2.5 pt-1",
								children: [
									pairingSuccessNotice && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "w-full rounded-[18px] bg-[#10B981]/12 px-4 py-2.5 text-xs text-[#065F46] dark:text-[#34D399] flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "flex items-center gap-2 font-medium",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, {
												className: "h-4 w-4 shrink-0",
												"aria-hidden": "true"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: pairingSuccessNotice })]
										}), onDismissPairingSuccessNotice && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: onDismissPairingSuccessNotice,
											className: "text-[11px] font-semibold underline hover:text-[#065F46] dark:hover:text-[#6EE7B7]",
											children: lang === "id" ? "Tutup" : "Dismiss"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: isStartBotButtonDisabled(info, busy),
										onClick: onStart,
										className: "cuyara-btn-interactive inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--md-primary)] px-5 py-2 text-xs sm:text-sm font-semibold text-[var(--md-on-primary)] hover:brightness-105 disabled:opacity-45 whitespace-nowrap",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Play, {
											className: "h-4 w-4",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: infoHydrated && !hasSavedSession && info.connectionState === "DISCONNECTED" ? lang === "id" ? "Start Bot (Tautkan WA)" : "Start Bot (Link WA)" : copy.controls.start })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: busy || info.connectionState === "DISCONNECTED" && info.unifiedConnectionState !== "SESSION_RESTORING",
										onClick: onStop,
										className: "cuyara-btn-interactive inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--md-surface-container-high)]/90 px-5 py-2 text-xs sm:text-sm font-semibold text-[var(--md-on-surface)] hover:bg-[#F43F5E]/20 hover:text-[#9F1239] dark:hover:text-[#FB7185] disabled:opacity-45 whitespace-nowrap",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Square, {
											className: "h-3.5 w-3.5 text-[#9F1239] dark:text-[#FB7185]",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: copy.controls.stop })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: busy,
										onClick: onReconnect,
										className: "cuyara-btn-interactive inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--md-surface-container-high)]/90 px-5 py-2 text-xs sm:text-sm font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-secondary-container)] hover:text-[var(--md-on-secondary-container)] disabled:opacity-45 whitespace-nowrap",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCw, {
											className: "h-3.5 w-3.5 text-[var(--md-primary)]",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: copy.controls.reconnect })]
									})
								]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: `border-t border-[var(--md-outline-variant)] bg-[var(--md-surface-dim)]/45 ${cardPadding} lg:col-span-5 lg:border-l lg:border-t-0 flex flex-col justify-between gap-5`,
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "space-y-1.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-xs font-medium text-[var(--md-on-surface-variant)]",
											children: copy.dashboard.runtimeStatusTitle
										}), /* @__PURE__ */ import_jsx_runtime.jsx(BotConnectionStateBadge, {
											state: info.connectionState,
											isMock: info.isMock,
											language: lang,
											sessionExists: hasSavedSession,
											authSessionStatus: info.authSessionStatus,
											runtimeState: info.runtimeState,
											unifiedConnectionState: info.unifiedConnectionState,
											stoppedByUser: info.stoppedByUser,
											desiredState: info.desiredState
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "inline-flex items-center gap-1.5 rounded-full bg-[var(--md-surface-container-high)]/85 px-3 py-1 font-mono text-[11px] font-semibold text-[var(--md-on-surface)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Cpu, {
											className: "h-3.5 w-3.5 text-[var(--md-primary)]",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: runtimeLifecycleLabel })]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("dl", {
									className: "divide-y divide-black/[0.07] dark:divide-white/[0.06] border-y border-black/[0.07] dark:border-white/[0.06] text-xs",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-3 py-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: lang === "id" ? "Bot Aktif" : "Active Bot"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("dd", {
												className: "font-mono font-medium text-[var(--md-on-surface)] text-right",
												children: [
													activeBotLabel,
													" (",
													info.connectionState,
													")"
												]
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-3 py-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: copy.dashboard.connectedNumberLabel
											}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "font-mono font-medium text-[var(--md-on-surface)] text-right",
												children: maskedConnectedPhone
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-3 py-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: copy.dashboard.sessionStatusLabel
											}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: `text-right ${authSessionDisplay.toneClass}`,
												children: authSessionDisplay.label
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-3 py-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: "Bridge Runtime"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "font-mono text-[var(--md-primary)] text-right break-words max-w-[230px]",
												children: info.isMock ? "Mock Adapter (Preview)" : info.runtimeLabel
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-3 py-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: lang === "id" ? "Uptime & Pesan (Masuk / Keluar)" : "Uptime & Messages (In / Out)"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("dd", {
												className: "font-mono text-[var(--md-on-surface)] text-right tabular-nums",
												children: [
													liveUptimeMs > 0 ? `${Math.floor(liveUptimeMs / 6e4)}m ${Math.floor(liveUptimeMs % 6e4 / 1e3)}s` : "0m 0s",
													" ",
													"· ",
													safeStats.messagesIn ?? 0,
													" / ",
													safeStats.messagesOut ?? 0
												]
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-3 py-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: lang === "id" ? "Bahasa, Mode & Daya" : "Language, Mode & Power"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("dd", {
												className: "font-mono text-[var(--md-on-surface)] text-right",
												children: [
													config.language.toUpperCase(),
													" · ",
													config.accessMode ?? "SELF",
													" · ",
													activeBatteryMode
												]
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-3 py-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: lang === "id" ? "Recovery Reconnect" : "Reconnect Recovery"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("dd", {
												className: "font-mono text-right",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: `font-semibold ${info.reconnectRecoveryStatus === "EXHAUSTED" ? "text-[#9F1239] dark:text-[#FB7185]" : info.reconnectRecoveryStatus === "WAITING_NETWORK" ? "text-[var(--md-primary)]" : info.reconnectRecoveryStatus === "RECONNECTING" ? "text-[#92400E] dark:text-[#FBBF24]" : info.reconnectRecoveryStatus === "RECOVERED" ? "text-[var(--md-primary)]" : "text-[var(--md-on-surface)]"}`,
														children: info.reconnectRecoveryStatus ?? "IDLE"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
														className: "text-[var(--md-on-surface-variant)]",
														children: [
															" ",
															"(#",
															info.reconnectAttempts ?? 0,
															info.networkState ? ` · ${info.networkState}` : "",
															")"
														]
													}),
													info.lastReconnectReason && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "block text-[11px] text-[var(--md-on-surface-variant)] truncate max-w-[230px]",
														children: info.lastReconnectReason
													})
												]
											})]
										}),
										info.latencySummary && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-3 py-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: lang === "id" ? "Latensi & Antrean" : "Latency & Queues"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("dd", {
												className: "font-mono text-[11px] text-[var(--md-on-surface)] text-right tabular-nums",
												children: [
													"avg ",
													info.latencySummary.avgLatencyMs,
													"ms · max ",
													info.latencySummary.maxLatencyMs,
													"ms",
													info.latencySummary.slowHandlersCount > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
														className: "text-[#92400E] dark:text-[#FBBF24]",
														children: [
															" ",
															"· slow ",
															info.latencySummary.slowHandlersCount
														]
													}),
													info.queueSummary && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
														className: "block text-[11px] text-[var(--md-on-surface-variant)]",
														children: [
															"Q: st ",
															info.queueSummary.storyPending,
															" · md ",
															info.queueSummary.mediaPending,
															" · bg",
															" ",
															info.queueSummary.backgroundPending,
															" · ai ",
															info.queueSummary.aiReplyPending
														]
													})
												]
											})]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-3 py-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: lang === "id" ? "Trigger & Privasi WA" : "Trigger & WA Privacy"
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("dd", {
												className: "font-mono text-[11px] text-[var(--md-on-surface)] text-right",
												children: [
													(config.commandTriggerMode ?? "PREFIX_OPTIONAL") === "PREFIX_OPTIONAL" ? lang === "id" ? "Prefix Opsional" : "Prefix Optional" : lang === "id" ? "Wajib Prefix" : "Prefix Required",
													config.customCommandPrefix ? ` (${config.customCommandPrefix})` : "",
													" ·",
													" ",
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: info.privacySummary?.markOnlineOnConnect ?? config.privacySettings?.markOnlineOnConnect ?? false ? "text-[#92400E] dark:text-[#FBBF24]" : "text-[var(--md-primary)]",
														children: info.privacySummary?.markOnlineOnConnect ?? config.privacySettings?.markOnlineOnConnect ?? false ? "Online: ON" : "Online: OFF"
													}),
													" · ",
													(info.privacySummary?.readReceiptsPrivacy ?? config.privacySettings?.readReceiptsPrivacy ?? "all") === "none" ? "Ticks: Grey" : "Ticks: Blue"
												]
											})]
										}),
										(info.lastError || powerThermal?.thermalThrottled) && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "py-2.5 space-y-1.5",
											children: [info.lastError && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-2.5 py-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
													className: "text-[#9F1239] dark:text-[#FB7185] font-semibold",
													children: lang === "id" ? "Peringatan / Error Terakhir" : "Latest Warning / Error"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
													className: "mt-0.5 font-mono text-[11px] text-[#9F1239] dark:text-[#FB7185] break-words",
													children: info.lastError
												})]
											}), powerThermal?.thermalThrottled && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2.5 py-1.5 font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(Thermometer, {
													className: "h-3.5 w-3.5 shrink-0",
													"aria-hidden": "true"
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
													"Thermal Governor: ",
													powerThermal.thermalState,
													powerThermal.nonEssentialPaused ? " (tugas berat ditunda)" : " (concurrency diturunkan)"
												] })]
											})]
										}),
										reliabilityStatus && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center justify-between gap-3 py-2.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
												className: "text-[var(--md-on-surface-variant)]",
												children: lang === "id" ? "Izin Latar Belakang" : "Background Guard"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
												className: "text-right",
												children: /* @__PURE__ */ import_jsx_runtime.jsx("button", {
													type: "button",
													onClick: onOpenBackgroundSetup,
													className: `font-mono font-semibold underline decoration-dotted underline-offset-4 ${reliabilityStatus.allRequiredReady ? "text-[var(--md-primary)]" : "text-[#92400E] dark:text-[#FBBF24]"}`,
													children: reliabilityStatus.allRequiredReady ? lang === "id" ? "Siap (3/3 Wajib)" : "Ready (3/3 Required)" : lang === "id" ? "Perlu Konfigurasi" : "Setup Required"
												})
											})]
										})
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start gap-2 text-[11px] leading-relaxed text-[var(--md-on-surface-variant)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Lock, {
										className: "mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "break-all",
										children: lang === "id" ? `Direktori sesi: ${info.sessionDirectory} (tersimpan lokal & terisolasi di Core).` : `Session directory: ${info.sessionDirectory} (stored locally & isolated in Core).`
									})]
								})
							]
						})]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(motion.section, {
				...fadeUp(.05),
				"aria-label": copy.dashboard.quickStatsTitle,
				className: "overflow-hidden rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "grid grid-cols-1 divide-y divide-black/[0.08] dark:divide-white/[0.08] sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "p-5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-medium text-[var(--md-on-surface-variant)]",
										children: "Auto Read Status"
									}), /* @__PURE__ */ import_jsx_runtime.jsx(Eye, {
										className: "h-4 w-4 text-[var(--md-primary)]",
										"aria-hidden": "true"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-2.5 font-display text-2xl font-bold tabular-nums text-[var(--md-on-surface)]",
									children: safeStats.storiesRead
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-1 text-xs text-[var(--md-on-surface-variant)]",
									children: config.autoReadStatus ? "ON · Siap membaca status" : "OFF · Dinonaktifkan"
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "p-5 sm:border-l sm:border-white/[0.08] xl:border-l-0",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-medium text-[var(--md-on-surface-variant)]",
										children: "Auto Like Status"
									}), /* @__PURE__ */ import_jsx_runtime.jsx(Heart, {
										className: "h-4 w-4 text-[var(--md-primary)]",
										"aria-hidden": "true"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-2.5 font-display text-2xl font-bold tabular-nums text-[var(--md-on-surface)]",
									children: safeStats.storiesLiked
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "mt-1 truncate text-xs text-[var(--md-on-surface-variant)]",
									children: ["Emoji: ", safeEmojis.length > 0 ? safeEmojis.join(" ") : "-"]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "p-5 sm:border-t sm:border-white/[0.08] xl:border-t-0",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-medium text-[var(--md-on-surface-variant)]",
										children: "Download Media & View Once"
									}), /* @__PURE__ */ import_jsx_runtime.jsx(Download, {
										className: "h-4 w-4 text-[var(--md-primary)]",
										"aria-hidden": "true"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-2.5 font-display text-2xl font-bold tabular-nums text-[var(--md-on-surface)]",
									children: safeStats.mediaDownloaded + safeStats.viewOnceCaptured
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "mt-1 text-xs text-[var(--md-on-surface-variant)]",
									children: [
										safeStats.mediaDownloaded,
										" story · ",
										safeStats.viewOnceCaptured,
										" view-once"
									]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "p-5 sm:border-l sm:border-t sm:border-white/[0.08] xl:border-l-0 xl:border-t-0",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-medium text-[var(--md-on-surface-variant)]",
										children: "Proteksi & Plugin Bot"
									}), /* @__PURE__ */ import_jsx_runtime.jsx(PhoneOff, {
										className: "h-4 w-4 text-[#92400E] dark:text-[#FBBF24]",
										"aria-hidden": "true"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-2.5 font-display text-2xl font-bold tabular-nums text-[var(--md-on-surface)]",
									children: safeStats.callsRejected + safeStats.groupKicks + (safeStats.deletedCaptured ?? 0) + (safeStats.editedCaptured ?? 0)
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "mt-1 text-xs text-[var(--md-on-surface-variant)]",
									children: [
										safeStats.callsRejected,
										" call · ",
										safeStats.deletedCaptured ?? 0,
										" del ·",
										" ",
										safeStats.editedCaptured ?? 0,
										" edit · ",
										safeStats.stickersCreated ?? 0,
										" stiker"
									]
								})
							]
						})
					]
				})
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(motion.section, {
				...fadeUp(.08),
				className: "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4",
				children: [
					{
						label: lang === "id" ? "QR & Pairing Code" : "QR & Pairing Code",
						desc: lang === "id" ? "Tautkan & kelola sesi WhatsApp" : "Link & manage WhatsApp sessions",
						icon: QrCode,
						onClick: () => onNavigate("pairing"),
						primary: true
					},
					{
						label: lang === "id" ? "Fitur & Perintah" : "Features & Commands",
						desc: lang === "id" ? "Status, Auto-Reply AI, & proteksi" : "Status, AI Auto-Reply & protection",
						icon: SlidersVertical,
						onClick: () => onNavigate("features"),
						primary: false
					},
					{
						label: "Blacklist & Whitelist",
						desc: `${safeBlackList.length} black · ${safeWhiteList.length} white`,
						icon: ShieldBan,
						onClick: () => onNavigate("lists"),
						primary: false
					},
					{
						label: "Post Story (#poststory)",
						desc: lang === "id" ? "Publikasi teks, foto, video & audio" : "Publish text, photo, video & audio",
						icon: Send,
						onClick: () => onNavigate("post-story"),
						primary: false
					},
					{
						label: "Plugin Host (OpenPluginHost)",
						desc: `${enabledPluginsCount} aktif · ${plugins.length} terpasang`,
						icon: Blocks,
						onClick: () => onNavigate("plugins-ecosystem"),
						primary: false
					},
					{
						label: lang === "id" ? "Pemantau Aktivitas" : "Activity Monitor",
						desc: lang === "id" ? "Event nyata runtime & statistik" : "Real runtime events & stats",
						icon: Activity,
						onClick: () => onOpenSystemControlTab ? onOpenSystemControlTab("activity") : onNavigate("system-control"),
						primary: false
					},
					{
						label: lang === "id" ? "Migrasi Terenkripsi" : "Encrypted Migration",
						desc: lang === "id" ? "Ekspor/Impor konfigurasi AES-256" : "AES-256 config export/import",
						icon: FolderLock,
						onClick: () => onOpenSystemControlTab ? onOpenSystemControlTab("migration") : onNavigate("system-control"),
						primary: false
					},
					{
						label: lang === "id" ? "Pemulihan & Setelan" : "Recovery & Settings",
						desc: lang === "id" ? "Mode pemula/teknis & diagnosa" : "Guided mode & incident recovery",
						icon: LifeBuoy,
						onClick: () => onOpenSystemControlTab ? onOpenSystemControlTab("recovery") : onNavigate("system-control"),
						primary: false
					}
				].map((card) => {
					const Icon = card.icon;
					return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: card.onClick,
						className: `cuyara-btn-interactive group flex min-h-[68px] items-center gap-3.5 rounded-xl border p-4 text-left ${card.primary ? "border-[var(--md-primary)]/50 bg-[var(--md-surface-container-high)] hover:border-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] hover:border-[var(--md-primary)]/50 hover:bg-[var(--md-surface-container-high)]"}`,
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: `flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${card.primary ? "border-[var(--md-primary)]/40 bg-[var(--md-primary-container)] text-[var(--md-on-surface)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-primary)]"}`,
							children: /* @__PURE__ */ import_jsx_runtime.jsx(Icon, {
								className: "h-4 w-4",
								"aria-hidden": "true"
							})
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-sm font-semibold text-[var(--md-on-surface)]",
								children: card.label
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "truncate text-xs text-[var(--md-on-surface-variant)]",
								children: card.desc
							})]
						})]
					}, card.label);
				})
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs(motion.section, {
				...fadeUp(.1),
				"data-testid": "connection-diagnostics-panel",
				className: "rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						className: "font-display text-base font-semibold text-[var(--md-on-surface)]",
						children: isId ? "Diagnostik Sesi, Pemulihan Otomatis & Notifikasi Reconnect" : "Session Persistence, Auto-Recovery & Reconnect Notification Diagnostics"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs text-[var(--md-on-surface-variant)]",
						children: isId ? "Status real-time penyimpanan kredensial, pemulihan jaringan/boot Android, dan pengiriman notifikasi WA (tanpa menampilkan rahasia/token)." : "Live credential persistence status, Android network/boot recovery state, and WA reconnect delivery telemetry (credentials redacted)."
					})] }), onOpenSystemControlTab && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => onOpenSystemControlTab("settings"),
						className: "inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-medium text-[var(--md-primary)] hover:border-[var(--md-primary)]/50 hover:text-[var(--md-primary)]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(BellRing, {
							className: "h-3.5 w-3.5",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Atur Notifikasi Reconnect" : "Reconnect Notifications" })]
					})]
				}), (() => {
					const sessionPersisted = hasSavedSession;
					const sessionRegistered = Boolean(info.sessionRegistered ?? hasSavedSession);
					const authReadable = info.authStorageReadable !== false;
					const lastAuthSave = info.lastAuthSaveAtMs ? formatIndonesianDateTime(info.lastAuthSaveAtMs) : isId ? "Belum tercatat" : "Not recorded";
					const lastSuccessConn = info.lastSuccessfulConnectionAtMs || info.connectedSinceMs ? formatIndonesianDateTime(info.lastSuccessfulConnectionAtMs ?? info.connectedSinceMs) : "-";
					const lastDisconnectReason = info.lastDisconnectReason || info.lastReconnectReason || "-";
					const networkStatusLabel = info.networkState ? `${info.networkState}${info.networkTransport && info.networkTransport !== "NONE" ? ` (${info.networkTransport})` : ""}` : info.networkOnline === false ? "OFFLINE" : "UNKNOWN";
					const runtimeStatusLabel = `${runtimeLifecycleLabel} · ${info.runtimeState ?? info.connectionState}`;
					const autoStartEnabled = Boolean(localRuntimeStatus?.autoStartEnabled ?? info.autoStartEnabled ?? (hasSavedSession && info.desiredState !== "STOPPED" && !info.stoppedByUser));
					const bootRecoveryStatus = localRuntimeStatus?.bootRecoveryStatus || info.bootRecoveryStatus || "IDLE";
					const nextRetryLabel = info.nextRetryAtMs && info.nextRetryAtMs > 0 ? formatIndonesianTimeOnly(info.nextRetryAtMs) : info.currentRetryDelayMs ? `${Math.round(info.currentRetryDelayMs / 1e3)}s` : "-";
					const lastRecoveryResult = info.recoveryResult || (info.lastRecoveryCause ? `${info.lastRecoveryCause} · OK` : "-");
					const notif = info.notificationDeliveryStatus;
					const notifSummary = notif ? `${notif.status ?? "IDLE"}${notif.recoveryCause ? ` (${notif.recoveryCause})` : ""} · Owner: ${notif.ownerStatus?.status ?? "-"} (${notif.ownerStatus?.targetMasked ?? "-"}) · Dev: ${notif.developerStatus?.status ?? "-"} (${notif.developerStatus?.targetMasked ?? "-"})` : "IDLE";
					const rows = [
						{
							label: "Unified connection state",
							value: info.unifiedConnectionState ?? info.connectionState,
							tone: info.unifiedConnectionState === "CONNECTED" ? "emerald" : info.unifiedConnectionState === "SESSION_INVALID" || info.unifiedConnectionState === "RECOVERY_FAILED" ? "rose" : info.unifiedConnectionState === "SESSION_RESTORING" || info.unifiedConnectionState === "RECONNECTING" ? "cyan" : info.unifiedConnectionState === "NETWORK_OFFLINE" ? "amber" : "neutral"
						},
						{
							label: "Session persisted",
							value: sessionPersisted ? "YES" : "NO",
							tone: sessionPersisted ? "emerald" : "amber"
						},
						{
							label: "Session registered",
							value: sessionRegistered ? "YES" : "NO",
							tone: sessionRegistered ? "emerald" : "amber"
						},
						{
							label: "Auth storage readable",
							value: authReadable ? `YES${typeof info.authFilesCount === "number" ? ` (${info.authFilesCount} files)` : ""}` : "NO",
							tone: authReadable ? "emerald" : "rose"
						},
						{
							label: "Last auth save timestamp",
							value: lastAuthSave,
							tone: "neutral"
						},
						{
							label: "Last successful connection",
							value: lastSuccessConn,
							tone: "neutral"
						},
						{
							label: "Last disconnect reason",
							value: lastDisconnectReason,
							tone: lastDisconnectReason !== "-" && !intentionalStop ? "amber" : "neutral"
						},
						{
							label: "Network status",
							value: networkStatusLabel,
							tone: networkStatusLabel.startsWith("OFFLINE") ? "rose" : "cyan"
						},
						{
							label: "Runtime status",
							value: runtimeStatusLabel,
							tone: backendReachable ? "emerald" : "amber"
						},
						{
							label: "Auto-start enabled",
							value: autoStartEnabled ? "YES" : "NO",
							tone: autoStartEnabled ? "emerald" : "neutral"
						},
						{
							label: "Boot recovery status",
							value: bootRecoveryStatus,
							tone: bootRecoveryStatus.includes("RESTRICTED") ? "amber" : "cyan"
						},
						{
							label: "Reconnect attempts",
							value: String(info.reconnectAttempts ?? 0),
							tone: (info.reconnectAttempts ?? 0) > 0 ? "amber" : "neutral"
						},
						{
							label: "Next retry",
							value: nextRetryLabel,
							tone: "neutral"
						},
						{
							label: "Last recovery result",
							value: lastRecoveryResult,
							tone: "neutral"
						},
						{
							label: "Notification delivery status",
							value: notifSummary,
							tone: notif?.status === "SENT" ? "emerald" : notif?.status === "FAILED" ? "rose" : notif?.status === "PARTIAL" ? "amber" : "neutral"
						}
					];
					const toneClass = (tone) => {
						if (tone === "emerald") return "text-[var(--md-primary)]";
						if (tone === "amber") return "text-[#92400E] dark:text-[#FBBF24]";
						if (tone === "rose") return "text-[#9F1239] dark:text-[#FB7185]";
						if (tone === "cyan") return "text-[var(--md-primary)]";
						return "text-[var(--md-on-surface)]";
					};
					return /* @__PURE__ */ import_jsx_runtime.jsx("dl", {
						className: "grid grid-cols-1 gap-x-6 divide-y divide-black/[0.06] dark:divide-white/[0.056] border-y border-black/[0.06] dark:border-white/[0.056] md:grid-cols-2",
						children: rows.map((row) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between gap-3 py-2.5 text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("dt", {
								className: "text-[var(--md-on-surface-variant)] shrink-0",
								children: row.label
							}), /* @__PURE__ */ import_jsx_runtime.jsx("dd", {
								className: `font-mono text-right break-words min-w-0 tabular-nums font-medium ${toneClass(row.tone)}`,
								children: row.value
							})]
						}, row.label))
					});
				})()]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs(motion.section, {
				...fadeUp(.12),
				className: "grid grid-cols-1 gap-6 lg:grid-cols-12",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 lg:col-span-5 flex flex-col justify-between gap-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-display text-base font-semibold text-[var(--md-on-surface)]",
							children: copy.dashboard.featureSummaryTitle
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: lang === "id" ? "Konfigurasi aktif yang berjalan pada runtime lokal perangkat" : "Active configuration running on the local device runtime"
						})] }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => onNavigate("features"),
							className: "text-xs font-medium text-[var(--md-primary)] hover:text-[var(--md-primary)] shrink-0",
							children: lang === "id" ? "Atur Fitur" : "Configure"
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "divide-y divide-black/[0.06] dark:divide-white/[0.056]",
						children: [
							featureSummary.map((item) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between py-2.5 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[var(--md-on-surface)]",
									children: item.label
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "inline-flex items-center gap-2 font-mono",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, {
										active: item.active,
										tone: item.active ? "success" : "muted"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: item.active ? "text-[var(--md-primary)]" : "text-[var(--md-on-surface-variant)]",
										children: item.active ? "ON" : "OFF"
									})]
								})]
							}, item.label)),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-3 py-2.5 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[var(--md-on-surface)]",
									children: "Filter & Prioritas"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => onNavigate("lists"),
									className: "font-mono text-[var(--md-on-surface-variant)] hover:text-[var(--md-primary)] text-right transition-colors",
									children: [
										safeBlackList.length,
										" black · ",
										safeWhiteList.length,
										" white ·",
										" ",
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "text-[#92400E] dark:text-[#FBBF24]",
											children: [(config?.priorityNumbers ?? []).length, " prioritas"]
										})
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-3 py-2.5 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "inline-flex items-center gap-1.5 text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(GitBranch, {
										className: "h-3.5 w-3.5 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Tujuan Penerusan (#tujuan)" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => onNavigate("routing-control"),
									className: "font-mono text-[var(--md-primary)] hover:underline text-right break-all",
									title: lang === "id" ? "Buka Destination Manager (#tujuan)" : "Open Destination Manager",
									children: [config.forwardTargetMode ?? "OWNER", config.forwardTargetMode && config.forwardTargetMode !== "OWNER" && config.forwardTargetJid ? ` · ${config.forwardTargetJid}` : ""]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between py-2.5 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[var(--md-on-surface)]",
									children: "Mode Akses (#self / #public)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: `font-mono font-semibold ${(config.accessMode ?? "SELF") === "SELF" ? "text-[#92400E] dark:text-[#FBBF24]" : "text-[var(--md-primary)]"}`,
									children: config.accessMode ?? "SELF"
								})]
							})
						]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 lg:col-span-7 flex flex-col",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-display text-base font-semibold text-[var(--md-on-surface)]",
							children: copy.dashboard.recentLogsTitle
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: lang === "id" ? "Pemantauan aktivitas bot dan sistem secara real-time (data sensitif disanitasi)" : "Real-time bot & system activity monitoring (sensitive data redacted)"
						})] }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => onNavigate("logs"),
							className: "text-xs font-medium text-[var(--md-primary)] hover:text-[var(--md-primary)] shrink-0",
							children: lang === "id" ? "Lihat Semua" : "View All"
						})]
					}), recentLogs.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-1 flex-col items-center justify-center py-10 text-center space-y-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(ScrollText, {
							className: "h-6 w-6 text-[var(--md-on-surface-variant)]",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: lang === "id" ? "Belum ada aktivitas tercatat." : "No runtime activity recorded yet."
						})]
					}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "divide-y divide-black/[0.08] dark:divide-white/[0.08]",
						children: recentLogs.map((entry) => {
							const SeverityIcon = entry.severity === "ERROR" ? CircleX : entry.severity === "WARN" ? TriangleAlert : entry.severity === "SUCCESS" ? CircleCheck : Info;
							const iconColor = entry.severity === "ERROR" ? "text-[#9F1239] dark:text-[#FB7185]" : entry.severity === "WARN" ? "text-[#92400E] dark:text-[#FBBF24]" : entry.severity === "SUCCESS" ? "text-[#065F46] dark:text-[#34D399]" : "text-[var(--md-primary)]";
							return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-start gap-3 py-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(SeverityIcon, {
									className: `mt-0.5 h-4 w-4 shrink-0 ${iconColor}`,
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0 flex-1 space-y-0.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs leading-relaxed text-[var(--md-on-surface)] break-words",
										children: entry.message
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums",
										children: [
											formatIndonesianTimeOnly(entry.timestampMs),
											" ",
											"· ",
											entry.category
										]
									})]
								})]
							}, entry.id);
						})
					})]
				})]
			}),
			!info.isMock && /* @__PURE__ */ import_jsx_runtime.jsxs(motion.section, {
				...fadeUp(.13),
				className: "rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Globe, {
								className: "h-5 w-5 text-[var(--md-primary)]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
								className: "font-display text-base font-semibold text-[var(--md-on-surface)]",
								children: isId ? "Status Remote & Ringkasan Operasional" : "Remote & Operational Summary"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-[var(--md-on-surface-variant)]",
								children: isId ? "Kesehatan tunnel jarak jauh, sesi WhatsApp aktif, dan pemulihan koneksi 1-klik" : "Cross-network tunnel health, active WhatsApp sessions, and 1-click connection recovery"
							})] })]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [onOpenSystemControlTab && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => onOpenSystemControlTab("security"),
								className: "inline-flex items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/12 px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/20",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Globe, {
									className: "h-3.5 w-3.5",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Kelola Remote" : "Manage Remote" })]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								disabled: recoveringOps || !backendReachable,
								onClick: () => {
									setRecoveringOps(true);
									setOpsFeedback(null);
									controlApiClient.recoverBotConnection().then((res) => {
										setOpsFeedback(res.message);
										return refreshOpsSummary();
									}).catch((err) => {
										setOpsFeedback(err instanceof Error ? err.message : "Gagal memulihkan koneksi.");
									}).finally(() => setRecoveringOps(false));
								},
								className: "inline-flex items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCw, {
									className: `h-3.5 w-3.5 ${recoveringOps ? "animate-spin" : ""}`,
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: recoveringOps ? "Memulihkan..." : isId ? "Pulihkan Koneksi" : "Recover Connection" })]
							})]
						})]
					}),
					opsFeedback && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "rounded-lg border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-3 py-2 text-xs text-[var(--md-primary)]",
						children: opsFeedback
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase text-[var(--md-on-surface-variant)]",
									children: "WhatsApp Aktif"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: `mt-1 font-mono text-sm font-bold tabular-nums ${opsSummary && opsSummary.waConnectedCount > 0 ? "text-[#065F46] dark:text-[#34D399]" : "text-[var(--md-on-surface)]"}`,
									children: opsSummary ? `${opsSummary.waConnectedCount} / ${opsSummary.waTotalCount}` : "—"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase text-[var(--md-on-surface-variant)]",
									children: "Tunnel Remote"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: `mt-1 font-mono text-sm font-bold ${opsSummary?.remoteTunnelState === "CONNECTED" ? "text-[#065F46] dark:text-[#34D399]" : opsSummary?.remoteTunnelState === "ERROR" ? "text-[#9F1239] dark:text-[#FB7185]" : opsSummary?.remoteMode === "DISABLED" ? "text-[var(--md-on-surface-variant)]" : "text-[#92400E] dark:text-[#FBBF24]"}`,
									children: opsSummary ? opsSummary.remoteTunnelState : "—"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase text-[var(--md-on-surface-variant)]",
									children: "Client Remote"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-1 font-mono text-sm font-bold text-[var(--md-primary)] tabular-nums",
									children: opsSummary ? `${opsSummary.remoteOnlineDevices} online · ${opsSummary.remoteActiveDevices} aktif` : "—"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase text-[var(--md-on-surface-variant)]",
									children: "LAN #DASBOR"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-1 font-mono text-sm font-bold text-[var(--md-on-surface)]",
									children: opsSummary ? opsSummary.lanRunning ? `AKTIF (${opsSummary.lanActiveTokens} token)` : "NONAKTIF" : "—"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase text-[var(--md-on-surface-variant)]",
									children: "RAM / Event Loop"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "mt-1 font-mono text-sm font-bold text-[var(--md-on-surface)] tabular-nums",
									children: opsSummary ? `${opsSummary.memoryRssMb}MB · ${opsSummary.eventLoopLagMs}ms` : "—"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] uppercase text-[var(--md-on-surface-variant)]",
									children: "Skor Kesehatan"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: `mt-1 font-mono text-sm font-bold tabular-nums ${opsSummary?.healthGrade === "OPTIMAL" ? "text-[var(--md-primary)]" : opsSummary?.healthGrade === "CRITICAL" ? "text-[#9F1239] dark:text-[#FB7185]" : "text-[#92400E] dark:text-[#FBBF24]"}`,
									children: opsSummary ? `${opsSummary.healthScore} (${opsSummary.healthGrade})` : "—"
								})]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs(motion.section, {
				...fadeUp(.14),
				className: "rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
						className: "font-display text-base font-semibold text-[var(--md-on-surface)]",
						children: lang === "id" ? "Status Kesiapan Fitur & Alat Pribadi" : "Feature & Personal Tools Readiness"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs text-[var(--md-on-surface-variant)]",
						children: lang === "id" ? "Status aktual setiap modul berdasarkan konfigurasi dan ketersediaan runtime perangkat" : "Actual module readiness based on current configuration and device runtime state"
					})] }), onOpenSystemControlTab && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => onOpenSystemControlTab("settings"),
						className: "inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/50 hover:text-[var(--md-on-surface)]",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Settings, { className: "h-3.5 w-3.5 text-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Setelan Core" : "Core Settings" })]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3",
					children: (() => {
						const badgeStyle = (badge) => {
							if (badge === "Available") return "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]";
							if (badge === "Needs Configuration") return "border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]";
							if (badge === "Disabled") return "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]";
							return "border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]";
						};
						const fwd = readinessData.forwarder;
						const fwdActiveDest = (Array.isArray(fwd?.destinations) ? fwd.destinations : []).filter((d) => d.enabled).length;
						const fwdBadge = info.isMock ? "Unsupported" : !fwd ? "Needs Configuration" : !fwd.enabled ? "Disabled" : fwdActiveDest > 0 ? "Available" : "Needs Configuration";
						const pay = readinessData.payments;
						const qrisReady = Boolean(pay && (pay.staticQrisEnabled && (pay.staticQrisPayloadConfigured || pay.staticQrisUploaded) || pay.dynamicQrisEnabled && pay.dynamicProvider !== "NONE"));
						const qrisBadge = info.isMock ? "Unsupported" : !pay ? "Needs Configuration" : qrisReady ? "Available" : !pay.staticQrisEnabled && !pay.dynamicQrisEnabled ? "Disabled" : "Needs Configuration";
						const ai = readinessData.ai;
						const activeAiProvider = ai?.providers?.[ai.activeProvider];
						const aiBadge = info.isMock ? "Unsupported" : !ai ? "Needs Configuration" : !ai.enabled ? "Disabled" : activeAiProvider?.configured ? "Available" : "Needs Configuration";
						const remSnap = readinessData.reminders;
						const remList = Array.isArray(remSnap?.reminders) ? remSnap.reminders : [];
						const todoList = Array.isArray(remSnap?.todos) ? remSnap.todos : [];
						const remActive = remList.filter((r) => r.status !== "COMPLETED").length;
						const remTodoOpen = todoList.filter((t) => !t.completed).length;
						const vaultSnap = readinessData.vault;
						return [
							{
								title: "Private Chat Forwarder",
								badge: fwdBadge,
								detail: info.isMock ? "Memerlukan runtime Node.js" : fwd?.enabled ? `${fwdActiveDest} tujuan aktif · format CUYARA MESSAGE FORWARD` : "Aktifkan untuk meneruskan chat pribadi 1-on-1",
								target: "private-forwarder"
							},
							{
								title: "Message Scheduler (#jadwal)",
								badge: info.isMock ? "Unsupported" : "Available",
								detail: info.isMock ? "Memerlukan runtime Node.js" : "Jadwal sekali, harian & mingguan (Asia/Jakarta)",
								target: "scheduler-broadcast"
							},
							{
								title: "Reminder & To-Do (#ingat / #todo)",
								badge: info.isMock ? "Unsupported" : "Available",
								detail: info.isMock ? "Memerlukan runtime Node.js" : `${remActive} pengingat aktif · ${remTodoOpen} to-do terbuka · tanpa API key`,
								target: "personal-reminders"
							},
							{
								title: "Personal Vault (#save / #vault)",
								badge: info.isMock ? "Unsupported" : "Available",
								detail: info.isMock ? "Memerlukan runtime Node.js" : `${vaultSnap?.stats?.totalItems ?? 0} item tersimpan lokal · tanpa API key`,
								target: "personal-vault"
							},
							{
								title: "QRIS Statis & Dinamis (#qris)",
								badge: qrisBadge,
								detail: info.isMock ? "Memerlukan runtime Node.js" : pay?.dynamicQrisEnabled ? `Provider: ${pay.dynamicProvider} · konfirmasi Owner manual` : pay?.staticQrisEnabled ? "QRIS Statis siap dipakai" : "Unggah payload QRIS statis / aktifkan LOCAL_EMVCO",
								target: "payment-settings"
							},
							{
								title: "AI Gemini (#ai / Smart Reply)",
								badge: aiBadge,
								detail: info.isMock ? "Memerlukan runtime Node.js" : activeAiProvider?.configured ? `Provider aktif: ${ai?.activeProvider} (${activeAiProvider.model})` : "Opsional — isi API key jika ingin fitur AI",
								target: "qr-pdf-tools"
							},
							{
								title: "Group Intelligence & Otomasi (34 Fitur)",
								badge: info.isMock ? "Unsupported" : "Available",
								detail: info.isMock ? "Memerlukan runtime Node.js" : "Dasbor grup, Smart Moderation, Visual Builder, Audit Rollback, Multi-Akun & Keandalan",
								target: "features"
							}
						].map((card) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => onNavigate(card.target),
							className: "flex flex-col justify-between gap-2 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 text-left transition-colors hover:border-[var(--md-primary)]/55 hover:bg-[var(--md-surface-container-high)]/80",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-start justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-display text-xs font-bold text-[var(--md-on-surface)]",
									children: card.title
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: `shrink-0 rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${badgeStyle(card.badge)}`,
									children: card.badge
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] text-[var(--md-on-surface-variant)] leading-relaxed",
								children: card.detail
							})]
						}, card.title));
					})()
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs(motion.section, {
				...fadeUp(.15),
				className: "rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-1",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2 text-xs text-[var(--md-on-surface-variant)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Radio, {
								className: "h-3.5 w-3.5 text-[var(--md-primary)]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "@ITSME.CUYA" })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "font-mono text-sm font-semibold text-[var(--md-on-surface)]",
							children: "itsmecuya/CUYARA-Core"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-[var(--md-on-surface-variant)]",
							children: lang === "id" ? "Platform otomasi WhatsApp mandiri di Android dengan manajemen multi-bot, AI Gemini, media, dan pemantauan aktivitas." : "Self-contained Android WhatsApp automation platform with multi-bot management, Gemini AI, media tools, and live monitoring."
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center gap-2 shrink-0",
					children: [
						onOpenBackgroundSetup && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: onOpenBackgroundSetup,
							className: `inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-medium ${reliabilityStatus?.allRequiredReady ? "border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)] hover:border-[var(--md-primary)]" : "border-[#F59E0B]/55 bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24] hover:bg-[#F59E0B]/25"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Izin Latar Belakang" : "Background Setup" })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => onNavigate("github"),
							className: `inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-medium ${releaseStatus?.hasUpdate ? "border-[#F59E0B]/60 bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24] hover:bg-[#F59E0B]/25" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(BellRing, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: releaseStatus?.hasUpdate ? `Update ${releaseStatus.latestVersion}` : copy.controls.checkUpdate })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => onNavigate("architecture"),
							className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3.5 py-1.5 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Package, {
								className: "h-3.5 w-3.5 text-[var(--md-primary)]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Cek Dependencies & Bridge" : "View Dependencies & Bridge" })]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("a", {
							href: AUTOREADSTORY_SOURCE_REPO,
							target: "_blank",
							rel: "noopener noreferrer",
							className: "inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "GitHub Repo" }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							})]
						})
					]
				})]
			})
		]
	});
};
// src/components/ErrorBoundary.tsx
var ErrorBoundary = class extends import_react.Component {
	constructor(props) {
		super(props);
		this.handleRetry = () => {
			this.setState({
				hasError: false,
				errorMessage: ""
			});
			this.props.onReset?.();
		};
		this.state = {
			hasError: false,
			errorMessage: ""
		};
	}
	static getDerivedStateFromError(error) {
		return {
			hasError: true,
			errorMessage: (error instanceof Error && typeof error.message === "string" && error.message.trim() ? error.message.trim() : "Terjadi kesalahan saat menampilkan halaman.").slice(0, 220)
		};
	}
	componentDidCatch(error) {
		if (typeof console !== "undefined" && typeof console.error === "function") console.error("[CUYARA ErrorBoundary]", error instanceof Error ? error.message : String(error));
	}
	componentDidUpdate(prevProps) {
		if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) this.setState({
			hasError: false,
			errorMessage: ""
		});
	}
	render() {
		if (!this.state.hasError) return this.props.children;
		const title = this.props.title ?? "Tampilan gagal dimuat";
		const description = this.props.description ?? "Terjadi kendala saat merender komponen. Data WhatsApp dan sesi Anda tetap aman.";
		const retryLabel = this.props.retryLabel ?? "Muat Ulang";
		const card = /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			role: "alert",
			className: "w-full max-w-lg rounded-2xl lg-modal-glass p-6 text-left",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex items-start gap-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/15 text-[#9F1239] dark:text-[#FB7185]",
					children: /* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
						className: "h-5 w-5",
						"aria-hidden": "true"
					})
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "min-w-0 flex-1 space-y-1.5",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "font-display text-base font-semibold text-[var(--md-on-surface)]",
							children: title
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
							children: description
						}),
						this.state.errorMessage && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "mt-2 truncate rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
							children: this.state.errorMessage
						})
					]
				})]
			}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "mt-5 flex flex-wrap justify-end gap-2",
				children: [this.props.onBackToDashboard && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					onClick: () => {
						this.setState({
							hasError: false,
							errorMessage: ""
						});
						this.props.onBackToDashboard?.();
					},
					className: "inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)]/50",
					children: /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: this.props.backToDashboardLabel ?? "Kembali ke Dashboard" })
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: this.handleRetry,
					className: "inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:brightness-110",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, {
						className: "h-3.5 w-3.5",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: retryLabel })]
				})]
			})]
		});
		if (this.props.fullScreen) return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
			className: "flex min-h-screen w-full items-center justify-center bg-[var(--md-surface-dim)] p-6 text-[var(--md-on-surface)]",
			children: card
		});
		return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
			className: "flex min-h-[260px] w-full items-center justify-center p-4",
			children: card
		});
	}
};
// src/components/RouteSuspenseGuard.tsx
function RouteSuspenseGuard({ language, timeoutMs = 8e3, onRetry, onBackToDashboard }) {
	const [stalled, setStalled] = import_react.useState(false);
	import_react.useEffect(() => {
		setStalled(false);
		const timer = setTimeout(() => {
			setStalled(true);
		}, Math.max(500, Math.floor(timeoutMs)));
		return () => clearTimeout(timer);
	}, [timeoutMs]);
	if (stalled) return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		role: "alert",
		className: "flex min-h-[260px] flex-col items-center justify-center gap-4 rounded-2xl border border-[#F59E0B]/35 bg-[var(--md-surface-container)]/92 p-8 text-center shadow-[0_12px_40px_rgba(0,0,0,0.65)]",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "flex h-11 w-11 items-center justify-center rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]",
				children: /* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
					className: "h-5 w-5",
					"aria-hidden": "true"
				})
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "max-w-md space-y-1.5",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "font-display text-sm font-semibold text-[var(--md-on-surface)]",
					children: language === "id" ? "Pemuatan modul halaman terlalu lama" : "Page module is taking longer than expected"
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
					children: language === "id" ? "Anda dapat mencoba memuat ulang modul ini atau kembali ke Dashboard tanpa kehilangan sesi." : "You can retry loading this module or return to the Dashboard safely."
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-center justify-center gap-2.5",
				children: [onRetry && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: onRetry,
					className: "inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:brightness-110",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, {
						className: "h-3.5 w-3.5",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Coba Muat Ulang" : "Retry Module" })]
				}), onBackToDashboard && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: onBackToDashboard,
					className: "inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)]/50",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(House, {
						className: "h-3.5 w-3.5",
						"aria-hidden": "true"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: language === "id" ? "Kembali ke Dashboard" : "Back to Dashboard" })]
				})]
			})
		]
	});
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		role: "status",
		"aria-live": "polite",
		className: "flex min-h-[260px] flex-col items-center justify-center gap-4 rounded-2xl lg-surface p-8 text-center",
		children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-8 w-8 animate-spin rounded-full border-2 border-[var(--md-primary)]/25 border-t-[var(--md-primary)]" }), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
			className: "font-mono text-xs text-[var(--md-on-surface-variant)]",
			children: language === "id" ? "Memuat modul halaman..." : "Loading workspace module..."
		})]
	});
}
// src/components/GitHubRepoPreview.tsx
var GitHubGlyph = ({ className = "h-4 w-4" }) => /* @__PURE__ */ import_jsx_runtime.jsx("svg", {
	viewBox: "0 0 24 24",
	className,
	fill: "currentColor",
	"aria-hidden": "true",
	children: /* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" })
});
// src/assets/images/cuyara_welcome_banner_1796400954989.jpg
var cuyara_welcome_banner_1796400954989_default = new URL("cuyara_welcome_banner_1796400954989-CiRLAfc0.jpg", import.meta.url).href;
// src/components/WelcomePopupModal.tsx
var WelcomePopupModal = ({ open, config, hasAppUpdate = false, latestAppVersion = null, releaseUrl = null, onClose, onDismissForever }) => {
	const prefersReducedMotion = useReducedMotion();
	const installedInfo = getInstalledAppVersionInfo();
	const isPrerelease = isPreReleaseVersion(installedInfo.versionName);
	const releaseChannel = getReleaseChannelLabel(installedInfo.versionName);
	const dismissalId = getWelcomeAppDismissalId(installedInfo);
	const [imgStage, setImgStage] = import_react.useState(config.imagePath ? "remote" : "bundled");
	import_react.useEffect(() => {
		setImgStage(config.imagePath ? "remote" : "bundled");
	}, [config.imagePath, open]);
	import_react.useEffect(() => {
		if (!open || typeof window === "undefined") return;
		const handleKey = (e) => {
			if (e.key === "Escape") onClose();
		};
		window.addEventListener("keydown", handleKey);
		return () => window.removeEventListener("keydown", handleKey);
	}, [open, onClose]);
	const activeImageSrc = imgStage === "remote" && config.imagePath ? config.imagePath : imgStage === "bundled" ? cuyara_welcome_banner_1796400954989_default : null;
	const targetReleasesUrl = releaseUrl || "https://github.com/itsmecuya/CUYARA-Core/releases";
	return /* @__PURE__ */ import_jsx_runtime.jsx(AnimatePresence, { children: open && /* @__PURE__ */ import_jsx_runtime.jsx(motion.div, {
		role: "dialog",
		"aria-modal": "true",
		"aria-labelledby": "cuyara-welcome-title",
		initial: { opacity: 0 },
		animate: { opacity: 1 },
		exit: { opacity: 0 },
		transition: { duration: prefersReducedMotion ? .05 : .22 },
		className: "fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/45 dark:bg-black/65 p-3 sm:p-4 backdrop-blur-[6px]",
		onClick: onClose,
		children: /* @__PURE__ */ import_jsx_runtime.jsxs(motion.div, {
			initial: prefersReducedMotion ? { opacity: 0 } : {
				opacity: 0,
				scale: .94,
				y: 14
			},
			animate: prefersReducedMotion ? { opacity: 1 } : {
				opacity: 1,
				scale: 1,
				y: 0
			},
			exit: prefersReducedMotion ? { opacity: 0 } : {
				opacity: 0,
				scale: .96,
				y: 8
			},
			transition: {
				duration: prefersReducedMotion ? .05 : .3,
				ease: [
					.16,
					1,
					.3,
					1
				]
			},
			onClick: (e) => e.stopPropagation(),
			className: "relative my-auto max-h-[92dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-[28px] lg-modal-glass",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "relative aspect-[16/9] w-full overflow-hidden bg-[var(--md-surface-dim)]",
				children: [
					activeImageSrc && imgStage !== "bundled" ? /* @__PURE__ */ import_jsx_runtime.jsx("img", {
						src: activeImageSrc,
						alt: config.title,
						referrerPolicy: "no-referrer",
						onError: () => setImgStage("gradient"),
						className: "h-full w-full object-cover"
					}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						"aria-hidden": "true",
						className: "flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--md-surface-dim)] via-[#0B1926] to-[#064E3B]",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(AppMark, {
							size: 72,
							glow: true
						})
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						"aria-hidden": "true",
						className: "pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--md-surface-container)] via-[var(--md-surface-container)]/40 to-[var(--md-surface-dim)]/50"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "absolute inset-x-4 top-4 flex items-center justify-between gap-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "inline-flex items-center gap-1.5 rounded-md border border-[var(--md-primary)]/40 bg-[var(--md-surface-dim)]/85 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--md-primary)] backdrop-blur-sm",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Sparkles, {
								className: "h-3 w-3",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: config.badge })]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: onClose,
							"aria-label": "Tutup jendela sambutan",
							className: "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-black/[0.14] dark:border-white/[0.14] bg-[var(--md-surface-dim)]/85 text-[var(--md-on-surface)] backdrop-blur-sm transition-colors hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]",
							children: /* @__PURE__ */ import_jsx_runtime.jsx(X, {
								className: "h-4 w-4",
								"aria-hidden": "true"
							})
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "absolute bottom-3 left-5 right-5 flex items-center gap-3",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(AppMark, {
							size: 42,
							glow: true
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "min-w-0 text-[11px] font-mono text-[var(--md-on-surface)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-display text-xs font-bold tracking-wide text-[var(--md-on-surface)]",
								children: ["CUYARA ", /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[var(--md-primary)]",
									children: "Core"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "truncate text-[var(--md-on-surface-variant)]",
								children: [
									formatInstalledVersionLabel(installedInfo),
									isPrerelease ? ` · ${releaseChannel}` : "",
									" · ",
									installedInfo.packageName
								]
							})]
						})]
					})
				]
			}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-4 px-5 pb-6 pt-5 sm:px-6 sm:pb-6",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "space-y-2.5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								id: "cuyara-welcome-title",
								className: "font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--md-on-surface)]",
								children: config.title
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-sm leading-relaxed text-[var(--md-on-surface)]",
								children: config.message
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
								children: "Jalankan bot WhatsApp langsung dari HP Android tanpa Termux atau VPS: tautkan via QR atau Pairing Code, gunakan command fleksibel (dengan atau tanpa prefix), Private Chat Forwarder, Personal Tools, migrasi konfigurasi terenkripsi, hingga kendali LAN lewat #DASBOR."
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[11px] text-[var(--md-on-surface)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "inline-flex items-center gap-1.5 font-medium text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(User, {
										className: "h-3.5 w-3.5 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Developer: SURYA ALFARIZKY · @ITSME.CUYA" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
									children: "Android 8–16 · arm64-v8a"
								})]
							})
						]
					}),
					hasAppUpdate && latestAppVersion && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "flex items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-4 py-3 text-xs",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2.5 text-[var(--md-on-surface)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, {
								className: "h-4 w-4 shrink-0 text-[#92400E] dark:text-[#FBBF24]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
								"Versi terbaru ",
								/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
									className: "text-[#92400E] dark:text-[#FBBF24]",
									children: latestAppVersion
								}),
								" ",
								"telah tersedia. Segera perbarui aplikasi untuk fitur & stabilitas optimal."
							] })]
						})
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col gap-3 border-t border-black/[0.08] dark:border-white/[0.08] pt-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: onClose,
								className: "cuyara-btn-interactive inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-2.5 text-xs font-semibold text-[var(--md-on-surface)] shadow-[0_0_24px_rgba(147,51,234,0.28)] hover:brightness-110",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Lanjutkan ke Control Center" }), /* @__PURE__ */ import_jsx_runtime.jsx(ArrowRight, {
									className: "h-4 w-4 shrink-0",
									"aria-hidden": "true"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-1 gap-2.5 sm:grid-cols-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("a", {
									href: "https://chat.whatsapp.com/JPFnTYtMgWk3ZTT5zk7q7d?s=cl&p=a&iam=2",
									target: "_blank",
									rel: "noopener noreferrer",
									className: "inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/12 px-4 py-2 text-xs font-semibold text-[var(--md-primary)] transition-colors hover:bg-[var(--md-primary-container)]/20",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx(MessageCircle, {
											className: "h-4 w-4 shrink-0",
											"aria-hidden": "true"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Gabung Komunitas" }),
										/* @__PURE__ */ import_jsx_runtime.jsx(ArrowUpRight, {
											className: "h-3.5 w-3.5 shrink-0",
											"aria-hidden": "true"
										})
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("a", {
									href: targetReleasesUrl,
									target: "_blank",
									rel: "noopener noreferrer",
									onClick: onClose,
									className: "inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)]/60",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: hasAppUpdate && latestAppVersion ? `Cek Update (${latestAppVersion})` : "Cek Update" }), /* @__PURE__ */ import_jsx_runtime.jsx(ArrowUpRight, {
										className: "h-3.5 w-3.5 shrink-0",
										"aria-hidden": "true"
									})]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-2.5 pt-0.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => onDismissForever(dismissalId),
									className: "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2 text-xs font-medium text-[var(--md-on-surface-variant)] transition-colors hover:border-[var(--md-primary)]/40 hover:text-[var(--md-on-surface)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(EyeOff, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Jangan tampilkan lagi" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: onClose,
									className: "inline-flex min-h-[38px] items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs font-medium text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)]/50",
									children: "Tutup"
								})]
							})
						]
					})
				]
			})]
		})
	}) });
};
// src/components/UpdateAvailableModal.tsx
function formatBytesMb(bytes) {
	if (!Number.isFinite(bytes) || bytes <= 0) return "-";
	const mb = bytes / 1048576;
	return `${mb.toFixed(mb >= 10 ? 1 : 2)} MB`;
}
var UpdateAvailableModal = ({ open, language, releaseStatus, onRemindLater, onClose }) => {
	const prefersReducedMotion = useReducedMotion();
	const isId = language === "id";
	const installedInfo = getInstalledAppVersionInfo();
	const nativeBridge = typeof window !== "undefined" ? window.__CuyaraCoreSystemBridge : void 0;
	const hasNativeUpdater = Boolean(nativeBridge && typeof nativeBridge.startAppUpdateDownload === "function");
	const [progress, setProgress] = import_react.useState(null);
	import_react.useEffect(() => {
		if (typeof window === "undefined") return;
		const prev = window.__cuyaraOnAppUpdateProgress;
		window.__cuyaraOnAppUpdateProgress = (payload) => {
			prev?.(payload);
			setProgress(payload);
		};
		return () => {
			window.__cuyaraOnAppUpdateProgress = prev;
		};
	}, []);
	import_react.useEffect(() => {
		if (!open || typeof window === "undefined") return;
		const onKeyDown = (e) => {
			if (e.key === "Escape" && progress?.state !== "DOWNLOADING") onRemindLater();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [
		open,
		onRemindLater,
		progress?.state
	]);
	if (!releaseStatus) return null;
	const apk = releaseStatus.apkAsset;
	const hasVerifiedApkUrl = Boolean(apk && isOfficialReleaseAssetUrl(apk.downloadUrl) && typeof apk.sha256 === "string" && /^[0-9a-f]{64}$/i.test(apk.sha256.trim()));
	const safeExternalUrl = (apk && isOfficialReleaseAssetUrl(apk.downloadUrl) ? apk.downloadUrl : null) || releaseStatus.releaseUrl || "https://github.com/itsmecuya/CUYARA-Core/releases";
	const isDownloading = progress?.state === "DOWNLOADING" || progress?.state === "VERIFYING";
	const isReady = progress?.state === "READY_TO_INSTALL" || progress?.state === "INSTALLER_LAUNCHED";
	const needsInstallPerm = progress?.state === "NEEDS_INSTALL_PERMISSION";
	const hasError = progress?.state === "ERROR";
	const handleStartDownload = () => {
		if (!hasNativeUpdater || !nativeBridge?.startAppUpdateDownload || !apk) return;
		const expectedCode = releaseStatus.latestVersionCode ?? 0;
		const raw = nativeBridge.startAppUpdateDownload(apk.downloadUrl, expectedCode, apk.sha256 ?? "", apk.name);
		try {
			setProgress(JSON.parse(raw));
		} catch {}
	};
	const handleInstallApk = () => {
		if (!nativeBridge?.installDownloadedApk) return;
		const raw = nativeBridge.installDownloadedApk();
		try {
			setProgress(JSON.parse(raw));
		} catch {}
	};
	const handleOpenUnknownSources = () => {
		nativeBridge?.openUnknownSourcesSettings?.();
	};
	const handleCancelDownload = () => {
		const raw = nativeBridge?.cancelAppUpdateDownload?.();
		if (raw) try {
			setProgress(JSON.parse(raw));
		} catch {}
	};
	const changelogLines = (releaseStatus.releaseNotes ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 12);
	return /* @__PURE__ */ import_jsx_runtime.jsx(AnimatePresence, { children: open && /* @__PURE__ */ import_jsx_runtime.jsx(motion.div, {
		role: "dialog",
		"aria-modal": "true",
		"aria-labelledby": "cuyara-update-modal-title",
		initial: { opacity: 0 },
		animate: { opacity: 1 },
		exit: { opacity: 0 },
		transition: { duration: prefersReducedMotion ? .05 : .2 },
		className: "fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/45 dark:bg-black/65 p-3 sm:p-4 backdrop-blur-[6px]",
		onClick: () => {
			if (!isDownloading) onRemindLater();
		},
		children: /* @__PURE__ */ import_jsx_runtime.jsxs(motion.div, {
			initial: prefersReducedMotion ? { opacity: 0 } : {
				opacity: 0,
				scale: .95,
				y: 12
			},
			animate: prefersReducedMotion ? { opacity: 1 } : {
				opacity: 1,
				scale: 1,
				y: 0
			},
			exit: prefersReducedMotion ? { opacity: 0 } : {
				opacity: 0,
				scale: .96,
				y: 8
			},
			transition: {
				duration: prefersReducedMotion ? .05 : .25,
				ease: [
					.16,
					1,
					.3,
					1
				]
			},
			onClick: (e) => e.stopPropagation(),
			className: "relative my-auto max-h-[92dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-[28px] lg-modal-glass p-5 sm:p-6 space-y-5",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-start justify-between gap-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-3 min-w-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(AppMark, {
							size: 40,
							glow: true
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "inline-flex items-center gap-1 rounded border border-[#F59E0B]/40 bg-[#F59E0B]/12 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#92400E] dark:text-[#FBBF24]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Sparkles, {
									className: "h-3 w-3",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Pembaruan Tersedia" : "Update Available" })]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								id: "cuyara-update-modal-title",
								className: "mt-1 font-display text-lg font-bold text-[var(--md-on-surface)] truncate",
								children: "CUYARA Core"
							})]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						disabled: isDownloading,
						onClick: onClose,
						"aria-label": isId ? "Tutup dialog pembaruan" : "Close update dialog",
						className: "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] disabled:opacity-40",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(X, {
							className: "h-4 w-4",
							"aria-hidden": "true"
						})
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "grid grid-cols-2 gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 text-xs",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-[11px] text-[var(--md-on-surface-variant)]",
							children: isId ? "Versi Terpasang" : "Installed Version"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "mt-0.5 font-mono text-sm font-bold text-[var(--md-on-surface)]",
							children: ["v", installedInfo.versionName]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
							children: [
								"Build ",
								installedInfo.versionCode,
								isPreReleaseVersion(installedInfo.versionName) ? ` · ${getReleaseChannelLabel(installedInfo.versionName)}` : ""
							]
						})
					] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "border-l border-black/[0.08] dark:border-white/[0.08] pl-3",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] text-[#92400E] dark:text-[#FBBF24]",
								children: isId ? "Versi Terbaru" : "Latest Version"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "mt-0.5 font-mono text-sm font-bold text-[var(--md-primary)]",
								children: releaseStatus.latestVersion ?? "-"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
								children: releaseStatus.latestVersionCode ? `Build ${releaseStatus.latestVersionCode}` : isId ? "Rilis Resmi GitHub" : "Official GitHub Release"
							})
						]
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "space-y-2",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
								className: "font-semibold text-[var(--md-on-surface)]",
								children: isId ? "Catatan Pembaruan (Changelog)" : "Release Notes"
							}), apk && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
								children: [
									apk.name,
									" ",
									apk.sizeBytes > 0 ? `(${formatBytesMb(apk.sizeBytes)})` : ""
								]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "max-h-40 overflow-y-auto rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-xs leading-relaxed text-[var(--md-on-surface)] space-y-1",
							children: changelogLines.length > 0 ? changelogLines.map((line, idx) => /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "break-words",
								children: line
							}, idx)) : /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[var(--md-on-surface-variant)]",
								children: isId ? "Peningkatan stabilitas koneksi WhatsApp, perbaikan bug, dan keamanan aplikasi tanpa menghapus data atau sesi yang sudah tertaut." : "Stability improvements, bug fixes, and security updates without erasing your existing WhatsApp session."
							})
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "flex items-center gap-1.5 text-[11px] text-[var(--md-primary)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
								className: "h-3.5 w-3.5 shrink-0",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Sumber terverifikasi: github.com/itsmecuya/CUYARA-Core · Data & sesi WA tetap aman." : "Verified source: github.com/itsmecuya/CUYARA-Core · App data & WA session preserved." })]
						})
					]
				}),
				progress && progress.state !== "IDLE" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 space-y-2.5 text-xs",
					children: [
						isDownloading && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-semibold text-[var(--md-on-surface)]",
									children: progress.state === "VERIFYING" ? isId ? "Memverifikasi integritas & sertifikat APK…" : "Verifying APK integrity & signature…" : isId ? "Mengunduh APK pembaruan…" : "Downloading update APK…"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-mono text-[#92400E] dark:text-[#FBBF24]",
									children: progress.progressPercent >= 0 ? `${progress.progressPercent}%` : "…"
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "h-2 w-full overflow-hidden rounded-full bg-[var(--md-surface-container-high)]",
								children: /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "h-full bg-[var(--md-primary-container)] transition-all duration-150",
									style: { width: `${progress.progressPercent >= 0 ? Math.min(100, progress.progressPercent) : 45}%` }
								})
							}),
							progress.bytesDownloaded > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-mono text-[11px] text-[var(--md-on-surface-variant)]",
								children: [formatBytesMb(progress.bytesDownloaded), progress.totalBytes > 0 ? ` / ${formatBytesMb(progress.totalBytes)}` : ""]
							})
						] }),
						isReady && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-start gap-2.5 text-[var(--md-primary)]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, {
								className: "mt-0.5 h-4 w-4 shrink-0",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-semibold",
								children: progress.state === "INSTALLER_LAUNCHED" ? isId ? "Pemasang Android dibuka. Ketuk Update/Pasang pada dialog sistem." : "Android Installer opened. Tap Update/Install on the system prompt." : isId ? "APK lolos verifikasi keamanan (Package ID, VersionCode & Sertifikat cocok)." : "APK verified successfully (Package ID, VersionCode & Signing key match)."
							}), progress.apkVersionCode > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "mt-0.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]",
								children: [
									"Build ",
									progress.apkVersionCode,
									progress.apkVersionName ? ` (v${progress.apkVersionName})` : ""
								]
							})] })]
						}),
						needsInstallPerm && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-2 text-[#92400E] dark:text-[#FBBF24]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-start gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
									className: "mt-0.5 h-4 w-4 shrink-0",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", { children: progress.errorMessage || (isId ? "Aktifkan izin \"Pasang aplikasi yang tidak dikenal\" untuk CUYARA Core, lalu tekan Pasang APK." : "Allow \"Install unknown apps\" for CUYARA Core, then tap Install APK.") })]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: handleOpenUnknownSources,
									className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#F59E0B]/60 bg-[#F59E0B]/15 px-3 py-1.5 font-semibold text-[#92400E] dark:text-[#FBBF24] hover:bg-[#F59E0B]/25",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Settings, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Buka Izin Pasang APK" : "Open Install Permission" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: handleInstallApk,
									className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:brightness-110",
									children: /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Pasang APK Sekarang" : "Install APK Now" })
								})]
							})]
						}),
						hasError && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-start gap-2 text-[#9F1239] dark:text-[#FB7185]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
								className: "mt-0.5 h-4 w-4 shrink-0",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", { children: progress.errorMessage || (isId ? "Gagal memproses pembaruan." : "Update failed.") })]
						})
					]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-1",
					children: [isDownloading ? /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: handleCancelDownload,
						className: "inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#F43F5E]/50 bg-[#F43F5E]/10 px-4 py-2 text-xs font-semibold text-[#9F1239] dark:text-[#FB7185] hover:bg-[#F43F5E]/20",
						children: isId ? "Batalkan Unduhan" : "Cancel Download"
					}) : /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: onRemindLater,
						className: "inline-flex min-h-[42px] items-center justify-center rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/40 hover:text-[var(--md-on-surface)]",
						children: isId ? "Nanti" : "Later"
					}), hasNativeUpdater && hasVerifiedApkUrl ? isReady ? /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: handleInstallApk,
						className: "inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-5 py-2 text-xs font-bold text-[var(--md-on-surface)] hover:brightness-110",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, {
							className: "h-4 w-4",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Pasang Pembaruan" : "Install Update" })]
					}) : /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						disabled: isDownloading,
						onClick: handleStartDownload,
						className: "inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-5 py-2 text-xs font-bold text-[var(--md-on-surface)] shadow-[0_0_24px_rgba(147,51,234,0.28)] hover:brightness-110 disabled:opacity-55",
						children: [hasError ? /* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
							className: "h-4 w-4",
							"aria-hidden": "true"
						}) : /* @__PURE__ */ import_jsx_runtime.jsx(Download, {
							className: "h-4 w-4",
							"aria-hidden": "true"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: hasError ? isId ? "Coba Unduh Ulang" : "Retry Download" : isId ? "Download Update" : "Download Update" })]
					}) : /* @__PURE__ */ import_jsx_runtime.jsxs("a", {
						href: safeExternalUrl,
						target: "_blank",
						rel: "noopener noreferrer",
						className: "inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-5 py-2 text-xs font-bold text-[var(--md-on-surface)] shadow-[0_0_24px_rgba(147,51,234,0.28)] hover:brightness-110",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx(Download, {
								className: "h-4 w-4",
								"aria-hidden": "true"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Download Update" }),
							/* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
								className: "h-3.5 w-3.5",
								"aria-hidden": "true"
							})
						]
					})]
				})
			]
		})
	}) });
};
// src/components/BackgroundSetupModal.tsx
var PREVIEW_OEM_PROFILES = [
	{
		label: "Preview Generic",
		value: "Browser Preview",
		key: "generic"
	},
	{
		label: "Xiaomi / MIUI",
		value: "Xiaomi Redmi",
		key: "xiaomi"
	},
	{
		label: "OPPO / ColorOS",
		value: "OPPO",
		key: "oppo"
	},
	{
		label: "Vivo / iQOO",
		value: "Vivo",
		key: "vivo"
	},
	{
		label: "Samsung",
		value: "Samsung",
		key: "samsung"
	}
];
function getCheckBadgeMeta(state, isId) {
	if (state === "ACTIVE") return {
		label: isId ? "Aktif" : "Active",
		className: "text-[#065F46] dark:text-[#34D399]"
	};
	if (state === "INACTIVE") return {
		label: isId ? "Belum aktif" : "Inactive",
		className: "text-[#9F1239] dark:text-[#FB7185]"
	};
	return {
		label: isId ? "Perlu dicek" : "Cannot verify",
		className: "text-[#92400E] dark:text-[#FBBF24]"
	};
}
function getOemBatteryButtonLabel(status, isId) {
	switch (status.oemProfileKey) {
		case "xiaomi": return isId ? "Buka Pengaturan Baterai Xiaomi (MIUI/HyperOS)" : "Open Xiaomi (MIUI/HyperOS) Battery Settings";
		case "oppo": return isId ? "Buka Pengaturan Baterai OPPO (ColorOS)" : "Open OPPO (ColorOS) Battery Settings";
		case "vivo": return isId ? "Buka Pengaturan Baterai Vivo / iQOO" : "Open Vivo / iQOO Battery Settings";
		case "samsung": return isId ? "Buka Pengaturan Baterai Samsung" : "Open Samsung Battery Settings";
		case "huawei": return isId ? "Buka Pengaturan Baterai Huawei" : "Open Huawei Battery Settings";
		default: return isId ? "Buka Pengaturan Baterai OEM" : "Open OEM Battery Settings";
	}
}
var BackgroundSetupModal = ({ open, language, status, adapter, onClosePreviewOrCompleted }) => {
	const prefersReducedMotion = useReducedMotion();
	const isId = language === "id";
	const [actionNotice, setActionNotice] = import_react.useState(null);
	const canDismissWithoutCompleting = !status.isNativeAndroid || status.allRequiredReady && status.setupCompleted;
	import_react.useEffect(() => {
		if (!open || !canDismissWithoutCompleting || typeof window === "undefined") return;
		const handleKey = (e) => {
			if (e.key === "Escape") onClosePreviewOrCompleted();
		};
		window.addEventListener("keydown", handleKey);
		return () => window.removeEventListener("keydown", handleKey);
	}, [
		open,
		canDismissWithoutCompleting,
		onClosePreviewOrCompleted
	]);
	import_react.useEffect(() => {
		if (!open || typeof window === "undefined" || !adapter.refreshStatus) return;
		const syncOnReturn = () => {
			adapter.refreshStatus?.();
		};
		const onVisibility = () => {
			if (typeof document !== "undefined" && document.visibilityState === "visible") syncOnReturn();
		};
		window.addEventListener("focus", syncOnReturn);
		if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisibility);
		return () => {
			window.removeEventListener("focus", syncOnReturn);
			if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisibility);
		};
	}, [open, adapter]);
	const checkStates = status.checkStates;
	const requiredStates = [
		checkStates.autostart,
		checkStates.notifications,
		checkStates.batteryOptimization
	];
	const allStates = [
		checkStates.autostart,
		checkStates.notifications,
		checkStates.batteryOptimization,
		checkStates.autoRevoke
	];
	const completedRequiredCount = requiredStates.filter((s) => s === "ACTIVE").length;
	const completedAllCount = allStates.filter((s) => s === "ACTIVE").length;
	const inactiveCount = allStates.filter((s) => s === "INACTIVE").length;
	const unverifiableCount = allStates.filter((s) => s === "UNVERIFIABLE").length;
	const progressPercent = Math.round(completedAllCount / 4 * 100);
	const autostartBadge = getCheckBadgeMeta(checkStates.autostart, isId);
	const notificationsBadge = getCheckBadgeMeta(checkStates.notifications, isId);
	const batteryBadge = getCheckBadgeMeta(checkStates.batteryOptimization, isId);
	const autoRevokeBadge = getCheckBadgeMeta(checkStates.autoRevoke, isId);
	const triggerNativeOrPreviewAction = (action, nativeTitleId, nativeTitleEn, previewSettingNameId, previewSettingNameEn, targetIntent) => {
		action();
		if (status.isNativeAndroid) setActionNotice({
			tone: "info",
			title: isId ? nativeTitleId : nativeTitleEn,
			detail: isId ? `Intent ${targetIntent} dibuka. Status izin tidak dianggap aktif hanya dari klik tombol dan akan diperiksa ulang otomatis saat Anda kembali.` : `Opened ${targetIntent}. Status is never marked active just by clicking and will re-check automatically on return.`
		});
		else setActionNotice({
			tone: "warning",
			title: isId ? `Pengaturan Android Membutuhkan Perangkat Asli (${previewSettingNameId})` : `Requires Native Android Device (${previewSettingNameEn})`,
			detail: isId ? `Browser Preview tidak dapat membuka Settings sistem (${targetIntent}) atau membaca izin Android nyata. Gunakan panel Simulator Pengujian Preview di atas untuk menguji alur status 0/3 → 3/3.` : `Browser Preview cannot launch OS Settings (${targetIntent}) or read real Android permissions. Use the Preview Simulator controls above to test state transitions.`
		});
	};
	const handleManualRefresh = () => {
		const refreshed = adapter.refreshStatus ? adapter.refreshStatus() : adapter.getStatus();
		setActionNotice({
			tone: "success",
			title: isId ? "Status Diperiksa Ulang" : "Status Re-Checked",
			detail: refreshed.isNativeAndroid ? isId ? `Status terbaru dibaca dari Android Native API (Izin Wajib: ${[
				refreshed.checkStates.autostart,
				refreshed.checkStates.notifications,
				refreshed.checkStates.batteryOptimization
			].filter((s) => s === "ACTIVE").length}/3).` : "Refreshed live status from Android Native APIs." : isId ? "Status Browser Preview Web Simulator disegarkan tanpa memalsukan izin Android native." : "Browser Preview Web Simulator state refreshed without fabricating native permissions."
		});
	};
	return /* @__PURE__ */ import_jsx_runtime.jsx(AnimatePresence, { children: open && /* @__PURE__ */ import_jsx_runtime.jsx(motion.div, {
		role: "dialog",
		"aria-modal": "true",
		"aria-labelledby": "cuyara-bg-setup-title",
		initial: { opacity: 0 },
		animate: { opacity: 1 },
		exit: { opacity: 0 },
		transition: { duration: prefersReducedMotion ? .05 : .2 },
		onClick: () => {
			if (canDismissWithoutCompleting) onClosePreviewOrCompleted();
		},
		className: "fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto overscroll-contain bg-black/45 dark:bg-black/65 p-3 sm:p-5 backdrop-blur-[6px]",
		children: /* @__PURE__ */ import_jsx_runtime.jsxs(motion.div, {
			initial: prefersReducedMotion ? { opacity: 0 } : {
				opacity: 0,
				scale: .97,
				y: 10
			},
			animate: prefersReducedMotion ? { opacity: 1 } : {
				opacity: 1,
				scale: 1,
				y: 0
			},
			exit: prefersReducedMotion ? { opacity: 0 } : {
				opacity: 0,
				scale: .98,
				y: 6
			},
			transition: {
				duration: prefersReducedMotion ? .05 : .2,
				ease: [
					.2,
					0,
					0,
					1
				]
			},
			onClick: (e) => e.stopPropagation(),
			className: "my-2 sm:my-auto w-full max-w-2xl max-h-[92dvh] overflow-y-auto overscroll-contain rounded-[28px] lg-modal-glass text-[var(--md-on-surface)]",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "border-b border-black/[0.07] dark:border-white/[0.08] px-5 py-4 sm:px-6 sm:py-5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-start justify-between gap-3 sm:gap-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-start gap-3 min-w-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(AppMark, { size: 40 }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "min-w-0 space-y-1",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex flex-wrap items-center gap-1.5 text-xs text-[var(--md-on-surface-muted)]",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-medium text-[var(--md-primary)]",
												children: isId ? "Optimasi latar belakang" : "Background optimization"
											}),
											status.isNativeAndroid && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												"aria-hidden": "true",
												children: "·"
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Setup wajib Android" : "Android mandatory" })] }),
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												"aria-hidden": "true",
												children: "·"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "tabular-nums",
												children: status.isNativeAndroid ? `${status.manufacturer}${status.model ? ` ${status.model}` : ""} · API ${status.androidSdk}` : `Simulator preview · API ${status.androidSdk}`
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
										id: "cuyara-bg-setup-title",
										className: "font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--md-on-surface)] [text-wrap:balance]",
										children: isId ? "Aktifkan izin agar bot tetap berjalan" : "Enable permissions to keep the bot running"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
										children: status.isNativeAndroid ? isId ? "Android sering menutup proses di latar belakang. Lengkapi 3 izin wajib di bawah supaya bot tidak berhenti sendiri." : "Android OEMs often stop background processes. Complete the 3 required permissions below." : isId ? "Anda membuka mode pratinjau browser. Izin Android asli tidak bisa dibaca dari browser dan hanya bisa diuji lewat simulator." : "Running in browser preview. Native Android permissions cannot be read from a browser; use the simulator below to test."
									})
								]
							})]
						}), canDismissWithoutCompleting ? /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: onClosePreviewOrCompleted,
							"aria-label": isId ? "Tutup dialog izin latar belakang" : "Close background setup",
							className: "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface-variant)] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] hover:text-[var(--md-on-surface)]",
							children: /* @__PURE__ */ import_jsx_runtime.jsx(X, {
								className: "h-4 w-4",
								"aria-hidden": "true"
							})
						}) : /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							title: isId ? "Lengkapi 3 izin wajib terlebih dahulu" : "Complete required steps first",
							className: "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F59E0B]/12 text-[#92400E] dark:text-[#FBBF24]",
							children: /* @__PURE__ */ import_jsx_runtime.jsx(Lock, {
								className: "h-4 w-4",
								"aria-hidden": "true"
							})
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "mt-4 space-y-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-2 text-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center gap-2 text-[var(--md-on-surface-variant)] tabular-nums",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-semibold text-[var(--md-on-surface)]",
										children: isId ? `Izin wajib ${completedRequiredCount}/3` : `Required ${completedRequiredCount}/3`
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										"aria-hidden": "true",
										className: "text-[var(--md-on-surface-muted)]",
										children: "·"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? `${completedAllCount} aktif · ${inactiveCount} belum aktif · ${unverifiableCount} perlu dicek` : `${completedAllCount} active · ${inactiveCount} inactive · ${unverifiableCount} unverifiable` })
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: handleManualRefresh,
									className: "inline-flex items-center gap-1.5 rounded-full bg-black/[0.045] dark:bg-white/[0.07] px-2.5 py-1 text-xs font-medium text-[var(--md-primary)] hover:bg-black/[0.07] dark:hover:bg-white/[0.11]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
										className: "h-3 w-3",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Periksa ulang" : "Refresh" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: `text-xs font-semibold tabular-nums ${status.allRequiredReady ? "text-[#065F46] dark:text-[#34D399]" : "text-[var(--md-on-surface-variant)]"}`,
									children: [progressPercent, "%"]
								})]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "h-1.5 w-full overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.09]",
							children: /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: `h-full rounded-full transition-all duration-300 ${status.allRequiredReady ? "bg-[#10B981]" : "bg-[var(--md-primary)]"}`,
								style: { width: `${progressPercent}%` }
							})
						})]
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "max-h-[64vh] space-y-3 overflow-y-auto px-4 py-4 sm:px-6",
					children: [
						!status.isNativeAndroid && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-2xl bg-black/[0.035] dark:bg-white/[0.04] p-3.5 space-y-2.5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Smartphone, {
											className: "h-4 w-4 text-[var(--md-primary)]",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-xs font-semibold text-[var(--md-on-surface)]",
											children: isId ? "Simulator pratinjau browser" : "Browser preview simulator"
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => {
											adapter.resetPreviewSimulation?.();
											setActionNotice({
												tone: "info",
												title: isId ? "Simulator Direset ke 0/3" : "Simulator Reset to 0/3",
												detail: isId ? "Semua status simulasi dikembalikan ke kondisi awal (Autostart belum aktif, status sistem tidak dapat diverifikasi di browser)." : "Simulated checks returned to initial state."
											});
										},
										className: "inline-flex items-center gap-1 rounded-full bg-[var(--md-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] border border-black/[0.07] dark:border-white/[0.08]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, {
											className: "h-3 w-3",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Reset" : "Reset" })]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] leading-relaxed text-[var(--md-on-surface-variant)]",
									children: isId ? "Kontrol ini hanya untuk mencoba alur progres 0/3 → 3/3 di browser tanpa perangkat Android." : "Use these toggles to test the 0/3 → 3/3 UI progression in browser preview."
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[11px] text-[var(--md-on-surface-muted)] mr-1",
										children: isId ? "Profil:" : "Profile:"
									}), PREVIEW_OEM_PROFILES.map((oem) => {
										const active = status.oemProfileKey === oem.key;
										return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => adapter.setPreviewManufacturer?.(oem.value),
											className: `rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${active ? "bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]" : "bg-[var(--md-surface)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
											children: oem.label
										}, oem.key);
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2 pt-0.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => adapter.simulatePreviewCheck?.({ notificationsEnabled: !status.notificationsEnabled }),
											className: `rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${status.notificationsEnabled ? "border-[var(--md-primary)]/60 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/50 hover:text-[var(--md-on-surface)]"}`,
											children: status.notificationsEnabled ? isId ? "Simulasi Notifikasi: AKTIF" : "Sim Notifications: ACTIVE" : isId ? "Simulasi Notifikasi: TIDAK TERVERIFIKASI" : "Sim Notifications: UNVERIFIABLE"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => adapter.simulatePreviewCheck?.({ batteryOptimizationIgnored: !status.batteryOptimizationIgnored }),
											className: `rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${status.batteryOptimizationIgnored ? "border-[var(--md-primary)]/60 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/50 hover:text-[var(--md-on-surface)]"}`,
											children: status.batteryOptimizationIgnored ? isId ? "Simulasi Baterai Bebas: AKTIF" : "Sim Battery Unrestricted: ACTIVE" : isId ? "Simulasi Baterai: TIDAK TERVERIFIKASI" : "Sim Battery: UNVERIFIABLE"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => adapter.simulatePreviewCheck?.({ autoRevokeWhitelisted: !status.autoRevokeWhitelisted }),
											className: `rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${status.autoRevokeWhitelisted ? "border-[var(--md-primary)]/60 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/50 hover:text-[var(--md-on-surface)]"}`,
											children: status.autoRevokeWhitelisted ? isId ? "Simulasi Auto-Revoke: AKTIF" : "Sim Auto-Revoke: ACTIVE" : isId ? "Simulasi Auto-Revoke: TIDAK TERVERIFIKASI" : "Sim Auto-Revoke: UNVERIFIABLE"
										})
									]
								})
							]
						}),
						actionNotice && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							role: "status",
							className: `flex items-start gap-2.5 rounded-2xl p-3.5 text-xs ${actionNotice.tone === "warning" ? "bg-[#F59E0B]/12 text-amber-800 dark:text-[#FDE68A]" : actionNotice.tone === "success" ? "bg-[#10B981]/12 text-[#065F46] dark:text-[#34D399]" : "bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Info, {
								className: "mt-0.5 h-4 w-4 shrink-0",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-0.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-semibold",
									children: actionNotice.title
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] opacity-90 leading-relaxed",
									children: actionNotice.detail
								})]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: `rounded-xl border p-4 transition-colors ${checkStates.autostart === "ACTIVE" ? "border-[var(--md-primary)]/45 bg-[var(--md-surface-container)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between",
								children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start gap-3",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: `mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${checkStates.autostart === "ACTIVE" ? "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]"}`,
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Power, {
											className: "h-4 w-4",
											"aria-hidden": "true"
										})
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "space-y-1",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex flex-wrap items-center gap-2",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
														className: "text-sm font-semibold text-[var(--md-on-surface)]",
														children: isId ? "1. Jalankan Otomatis / Mulai Otomatis (Autostart)" : "1. Enable Autostart / Background Launch"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "text-[11px] font-medium text-[#9F1239] dark:text-[#FB7185]",
														children: isId ? "Wajib" : "Required"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														"aria-hidden": "true",
														className: "text-[var(--md-on-surface-muted)]",
														children: "·"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: `text-[11px] font-semibold ${autostartBadge.className}`,
														children: autostartBadge.label
													})
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
												children: isId ? "Arahkan ke pengaturan Autostart pabrikan (Xiaomi/OPPO/Vivo/Huawei/Samsung) lalu aktifkan untuk CUYARA Core agar proses latar belakang tidak diblokir." : "Open OEM Autostart settings and allow CUYARA Core so the OS does not block background startup."
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[11px] text-[var(--md-on-surface-muted)]",
												children: isId ? "Android tidak menyediakan API universal untuk membaca status Autostart secara langsung; lakukan konfirmasi manual hanya setelah Anda mengaktifkannya di Settings." : "Android cannot universally read OEM Autostart toggles; confirm manually only after enabling it in Settings."
											})
										]
									})]
								})
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "mt-3 flex flex-wrap items-center gap-2.5 pl-0 sm:pl-12",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => triggerNativeOrPreviewAction(() => adapter.openAutostartSettings(), "Membuka Pengaturan Autostart OEM", "Opening OEM Autostart Settings", "Autostart OEM", "OEM Autostart", status.recommendedAutoStartIntent),
									className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Buka Pengaturan Mulai Otomatis" : "Open Autostart Settings" }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
										className: "h-3.5 w-3.5 text-[var(--md-primary)]",
										"aria-hidden": "true"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => {
										const next = !status.autostartConfirmedByUser;
										adapter.confirmAutostartEnabled(next);
										setActionNotice({
											tone: next ? "success" : "info",
											title: next ? isId ? "Konfirmasi Manual Autostart Disimpan" : "Manual Autostart Confirmation Saved" : isId ? "Konfirmasi Autostart Dibatalkan" : "Autostart Confirmation Cleared",
											detail: next ? isId ? "Langkah Autostart ditandai aktif berdasarkan konfirmasi manual Anda (Android tidak dapat memverifikasi status ini secara otomatis)." : "Autostart marked active by manual confirmation." : isId ? "Status Autostart dikembalikan ke BELUM AKTIF." : "Autostart returned to INACTIVE."
										});
									},
									className: `inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${checkStates.autostart === "ACTIVE" ? "border-[var(--md-primary)]/60 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(CircleCheck, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: checkStates.autostart === "ACTIVE" ? isId ? "Mulai Otomatis Sudah Aktif (Konfirmasi Manual)" : "Autostart Confirmed" : isId ? "Saya Sudah Aktifkan Mulai Otomatis" : "I Have Enabled Autostart" })]
								})]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: `rounded-xl border p-4 transition-colors ${checkStates.notifications === "ACTIVE" ? "border-[var(--md-primary)]/45 bg-[var(--md-surface-container)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]"}`,
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start gap-3",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: `mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${checkStates.notifications === "ACTIVE" ? "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]"}`,
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Bell, {
											className: "h-4 w-4",
											"aria-hidden": "true"
										})
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "space-y-1",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex flex-wrap items-center gap-2",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
														className: "text-sm font-semibold text-[var(--md-on-surface)]",
														children: isId ? "2. Izin Seluruh Notifikasi" : "2. Allow All Notifications"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "text-[11px] font-medium text-[#9F1239] dark:text-[#FB7185]",
														children: isId ? "Wajib" : "Required"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														"aria-hidden": "true",
														className: "text-[var(--md-on-surface-muted)]",
														children: "·"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: `text-[11px] font-semibold ${notificationsBadge.className}`,
														children: notificationsBadge.label
													})
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
												children: isId ? "Wajib agar Foreground Service bot WhatsApp tetap terlihat oleh Android 13+ dan tidak dihentikan diam-diam." : "Required so Android 13+ keeps the persistent bot Foreground Service alive."
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[11px] text-[var(--md-on-surface-muted)]",
												children: status.isNativeAndroid ? isId ? "Terverifikasi langsung melalui API POST_NOTIFICATIONS & NotificationManager Android." : "Verified directly via Android POST_NOTIFICATIONS & NotificationManager API." : checkStates.notifications === "ACTIVE" ? isId ? "Status aktif disimulasikan di Web Preview (bukan hasil pembacaan sistem Android)." : "Active state simulated in Web Preview only." : isId ? "Di Web Preview, status izin notifikasi Android tidak dapat diverifikasi oleh sistem." : "In Web Preview, native Android notification status cannot be verified."
											})
										]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => triggerNativeOrPreviewAction(() => adapter.requestNotifications(), "Membuka Pengaturan Notifikasi Android", "Opening Android Notification Settings", "Izin Notifikasi Android", "Android Notifications", "android.settings.APP_NOTIFICATION_SETTINGS"),
									className: `inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${checkStates.notifications === "ACTIVE" ? "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-[var(--md-primary)]/60 bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Buka Pengaturan Notifikasi" : "Open Notification Settings" }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
										className: "h-3.5 w-3.5 text-[var(--md-primary)]",
										"aria-hidden": "true"
									})]
								})]
							})
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: `rounded-xl border p-4 transition-colors ${checkStates.batteryOptimization === "ACTIVE" ? "border-[var(--md-primary)]/45 bg-[var(--md-surface-container)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]"}`,
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-col gap-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start gap-3",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: `mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${checkStates.batteryOptimization === "ACTIVE" ? "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]"}`,
										children: /* @__PURE__ */ import_jsx_runtime.jsx(BatteryCharging, {
											className: "h-4 w-4",
											"aria-hidden": "true"
										})
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "space-y-1",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex flex-wrap items-center gap-2",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
														className: "text-sm font-semibold text-[var(--md-on-surface)]",
														children: isId ? "3. Matikan Penghematan Baterai (Tidak Dibatasi)" : "3. Disable Battery Optimization (Unrestricted)"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "text-[11px] font-medium text-[#9F1239] dark:text-[#FB7185]",
														children: isId ? "Wajib" : "Required"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														"aria-hidden": "true",
														className: "text-[var(--md-on-surface-muted)]",
														children: "·"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: `text-[11px] font-semibold ${batteryBadge.className}`,
														children: batteryBadge.label
													})
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
												children: isId ? "Matikan Penghemat Baterai / pilih \"Tidak ada pembatasan\" agar Doze Mode Android tidak memutus koneksi bot WhatsApp." : "Disable Battery Saver / choose \"No restrictions\" so Android Doze mode does not drop the WhatsApp socket."
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[11px] text-[var(--md-on-surface-muted)]",
												children: status.isNativeAndroid ? isId ? "Terverifikasi melalui PowerManager.isIgnoringBatteryOptimizations(). Membuka Settings tidak otomatis menandai aktif hingga sistem mengonfirmasi." : "Verified via PowerManager.isIgnoringBatteryOptimizations(). Opening Settings does not mark it active until confirmed by Android." : isId ? "Pengecualian optimasi baterai hanya dapat dibaca dari perangkat Android; menekan tombol Setelan tidak mengaktifkan status secara otomatis." : "Battery optimization exemption requires an Android device; clicking Settings never auto-enables this status."
											})
										]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2.5 pl-0 sm:pl-12",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => triggerNativeOrPreviewAction(() => adapter.requestDisableBatteryOptimization(), "Membuka Pengaturan Optimasi Baterai Android", "Opening Battery Optimization Settings", "Optimasi Baterai Android", "Battery Optimization", "android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS"),
										className: `inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${checkStates.batteryOptimization === "ACTIVE" ? "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]" : "border-[var(--md-primary)]/60 bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Buka Optimasi Baterai Android" : "Open Battery Optimization" }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
											className: "h-3.5 w-3.5 text-[var(--md-primary)]",
											"aria-hidden": "true"
										})]
									}), status.hasOemAutostartScreen && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => triggerNativeOrPreviewAction(() => adapter.openOemBatterySettings(), "Membuka Pengaturan Baterai OEM", "Opening OEM Battery Settings", "Baterai OEM", "OEM Battery Saver", status.recommendedBatteryIntent),
										className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: getOemBatteryButtonLabel(status, isId) }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
											className: "h-3.5 w-3.5 text-[var(--md-on-surface-variant)]",
											"aria-hidden": "true"
										})]
									})]
								})]
							})
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: `rounded-xl border p-4 transition-colors ${checkStates.autoRevoke === "ACTIVE" ? "border-[var(--md-primary)]/45 bg-[var(--md-surface-container)]" : "border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]"}`,
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start gap-3",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: `mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${checkStates.autoRevoke === "ACTIVE" ? "border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]" : "border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]"}`,
										children: checkStates.autoRevoke === "ACTIVE" ? /* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
											className: "h-4 w-4",
											"aria-hidden": "true"
										}) : /* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, {
											className: "h-4 w-4",
											"aria-hidden": "true"
										})
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "space-y-1",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex flex-wrap items-center gap-2",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
														className: "text-sm font-semibold text-[var(--md-on-surface)]",
														children: isId ? "4. Semua Izin Aplikasi & Nonaktifkan Auto-Revoke" : "4. App Permissions & Disable Auto-Revoke"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "text-[11px] font-medium text-[var(--md-on-surface-muted)]",
														children: isId ? "Disarankan" : "Recommended"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														"aria-hidden": "true",
														className: "text-[var(--md-on-surface-muted)]",
														children: "·"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: `text-[11px] font-semibold ${autoRevokeBadge.className}`,
														children: autoRevokeBadge.label
													})
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-xs leading-relaxed text-[var(--md-on-surface-variant)]",
												children: isId ? "Nonaktifkan \"Jeda aktivitas aplikasi jika tidak digunakan\" agar izin tidak dicabut otomatis oleh Android." : "Disable \"Pause app activity if unused\" so Android does not automatically revoke permissions."
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[11px] text-[var(--md-on-surface-muted)]",
												children: status.isNativeAndroid ? status.autoRevokeSupportedByApi ? isId ? "Status Auto-Revoke diperiksa melalui PackageManager.isAutoRevokeWhitelisted (Android API 30+)." : "Auto-Revoke checked via PackageManager.isAutoRevokeWhitelisted (Android API 30+)." : isId ? `Perangkat Anda menggunakan API ${status.androidSdk}; Android baru mendukung pembacaan status Auto-Revoke mulai API 30.` : `Device is API ${status.androidSdk}; Android Auto-Revoke status verification requires API 30+.` : isId ? "Di Browser Preview, status Auto-Revoke sistem tidak dapat dibaca oleh browser. Item ini tetap berstatus DISARANKAN." : "In Browser Preview, OS Auto-Revoke status cannot be read. This item always remains RECOMMENDED."
											})
										]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => triggerNativeOrPreviewAction(() => adapter.openAppPermissionsSettings(), "Membuka Pengaturan Izin Aplikasi & Auto-Revoke", "Opening App Permissions & Auto-Revoke Settings", "Izin Aplikasi & Auto-Revoke", "App Permissions & Auto-Revoke", "android.settings.APPLICATION_DETAILS_SETTINGS / ACTION_AUTO_REVOKE_PERMISSIONS"),
									className: "inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Buka Izin Aplikasi" : "Open App Permissions" }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
										className: "h-3.5 w-3.5 text-[var(--md-primary)]",
										"aria-hidden": "true"
									})]
								})]
							})
						})
					]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-col-reverse gap-2.5 border-t border-black/[0.07] dark:border-white/[0.08] bg-[var(--md-surface-container-low)]/75 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "text-xs text-[var(--md-on-surface-variant)]",
						children: status.allRequiredReady ? isId ? "Semua 3 izin wajib sudah aktif." : "All 3 required permissions are ready." : isId ? `Lengkapi 3 izin wajib (${completedRequiredCount}/3) untuk melanjutkan.` : `Complete all 3 required checks (${completedRequiredCount}/3) to continue.`
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center justify-end gap-2.5",
						children: [!status.isNativeAndroid && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: onClosePreviewOrCompleted,
							className: "inline-flex min-h-[38px] items-center justify-center rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[var(--md-surface)] px-4 py-1.5 text-xs font-medium text-[var(--md-on-surface)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]",
							children: isId ? "Tutup preview" : "Close preview"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							disabled: !status.allRequiredReady,
							onClick: () => {
								if (adapter.completeSetup().setupCompleted) onClosePreviewOrCompleted();
							},
							className: "cuyara-btn-interactive inline-flex min-h-[38px] items-center justify-center gap-2 rounded-full bg-[var(--md-primary)] px-5 py-1.5 text-xs font-semibold text-[var(--md-on-primary)] hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
								className: "h-4 w-4",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Selesai & jalankan" : "Complete & launch" })]
						})]
					})]
				})
			]
		})
	}) });
};
// src/components/MandatoryLocationPermissionPage.tsx
var MandatoryLocationPermissionPage = ({ language, permissions, evaluation, verifying, onRequestLocationPermission, onOpenAppSettings, onOpenLocationSettings, onReverify, onContinueWithRecordedHardwareStatus }) => {
	const isId = language === "id";
	const loc = permissions.location;
	const badgeText = evaluation.phase === "VERIFYING" ? isId ? "MEMVERIFIKASI LOKASI" : "VERIFYING LOCATION" : evaluation.phase === "GPS_ATTENTION_REQUIRED" ? isId ? "GPS PERLU PERHATIAN" : "GPS ATTENTION REQUIRED" : evaluation.isPermanentlyDenied ? isId ? "DITOLAK PERMANEN" : "PERMANENTLY DENIED" : loc.state === "DENIED" ? isId ? "IZIN DITOLAK" : "PERMISSION DENIED" : isId ? "WAJIB DIIZINKAN" : "PERMISSION REQUIRED";
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		role: "region",
		"aria-label": isId ? "Gerbang Wajib Izin Lokasi" : "Mandatory Location Permission Gate",
		className: "min-h-screen w-full bg-[var(--md-surface-dim)] text-[var(--md-on-surface)] flex items-center justify-center p-4 sm:p-6",
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "w-full max-w-xl rounded-[28px] lg-modal-glass overflow-hidden",
			children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "border-b border-black/[0.07] dark:border-white/[0.08] px-5 py-4 sm:px-6 sm:py-5",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-start gap-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(AppMark, { size: 40 }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "min-w-0 space-y-1",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-1.5 text-xs text-[var(--md-on-surface-muted)]",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx(Lock, {
									className: "h-3.5 w-3.5 text-[#92400E] dark:text-[#FBBF24]",
									"aria-hidden": "true"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-medium text-[var(--md-on-surface-variant)]",
									children: isId ? "Kebijakan wajib" : "Mandatory policy"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									"aria-hidden": "true",
									children: "·"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-medium text-[#9F1239] dark:text-[#FB7185]",
									children: badgeText.charAt(0) + badgeText.slice(1).toLowerCase()
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("h1", {
							className: "font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--md-on-surface)] [text-wrap:balance]",
							children: isId ? evaluation.titleId : evaluation.titleEn
						})]
					})]
				})
			}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-4 px-5 py-5 sm:px-6",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-2",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-start gap-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
								children: evaluation.phase === "VERIFYING" ? /* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, {
									className: "h-4 w-4 animate-spin",
									"aria-hidden": "true"
								}) : evaluation.phase === "GPS_ATTENTION_REQUIRED" ? /* @__PURE__ */ import_jsx_runtime.jsx(ShieldAlert, {
									className: "h-4 w-4 text-amber-700 dark:text-amber-300",
									"aria-hidden": "true"
								}) : /* @__PURE__ */ import_jsx_runtime.jsx(MapPin, {
									className: "h-4 w-4",
									"aria-hidden": "true"
								})
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-1.5 text-xs leading-relaxed text-[var(--md-on-surface)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", { children: isId ? evaluation.messageId : evaluation.messageEn }), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[var(--md-on-surface-variant)]",
									children: isId ? "Mengapa izin ini wajib: CUYARA Core menyertakan wilayah dan koordinat perangkat pada notifikasi teknis koneksi/aktivasi developer agar identitas runtime terverifikasi. Lokasi diambil secara on-demand tanpa pelacakan latar belakang." : "Why this is required: CUYARA Core includes verified region and device coordinates in developer connection/activation notifications. Location is queried strictly on-demand with no background tracking."
								})]
							})]
						})
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-xl bg-black/[0.035] dark:bg-white/[0.04] px-3.5 py-2.5 flex items-center justify-between",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "text-[var(--md-on-surface-variant)]",
								children: isId ? "Izin Android" : "Android Permission"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: loc.granted ? "text-[#065F46] dark:text-[#34D399] font-semibold" : "text-[#9F1239] dark:text-[#FB7185] font-semibold",
								children: loc.granted ? isId ? "Diizinkan" : "Granted" : loc.state
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-xl bg-black/[0.035] dark:bg-white/[0.04] px-3.5 py-2.5 flex items-center justify-between",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "text-[var(--md-on-surface-variant)]",
								children: isId ? "Dashboard Utama" : "Main Dashboard"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "text-[#92400E] dark:text-[#FBBF24] font-semibold",
								children: isId ? "Terkunci" : "Locked"
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-col gap-2.5 pt-1",
						children: [
							evaluation.phase === "PERMISSION_REQUIRED" && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								disabled: verifying,
								onClick: evaluation.isPermanentlyDenied ? onOpenAppSettings : onRequestLocationPermission,
								className: "inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[var(--md-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--md-on-primary)] hover:brightness-105 disabled:opacity-50",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(LocateFixed, {
									className: "h-4 w-4",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: evaluation.isPermanentlyDenied ? isId ? "Buka Pengaturan Aplikasi (Izin Lokasi)" : "Open App Settings (Location Permission)" : isId ? "Izinkan Lokasi" : "Allow Location" })]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: onOpenAppSettings,
									className: "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-black/[0.14] dark:border-white/[0.14] bg-[var(--md-surface-container-high)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
										className: "h-3.5 w-3.5 text-[var(--md-primary)]",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Buka Pengaturan Aplikasi" : "Open App Settings" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: verifying,
									onClick: onReverify,
									className: "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-primary)] hover:border-[var(--md-primary)] disabled:opacity-50",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
										className: `h-3.5 w-3.5 ${verifying ? "animate-spin" : ""}`,
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Periksa Ulang Izin" : "Re-check Permission" })]
								})]
							})] }),
							evaluation.phase === "VERIFYING" && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								disabled: true,
								className: "inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-2.5 text-xs font-semibold text-cyan-800 dark:text-cyan-200 opacity-85",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, {
									className: "h-4 w-4 animate-spin",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Memverifikasi status lokasi perangkat..." : "Verifying device location..." })]
							}),
							evaluation.phase === "GPS_ATTENTION_REQUIRED" && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: onOpenLocationSettings,
									className: "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
										className: "h-3.5 w-3.5",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Buka Pengaturan GPS" : "Open GPS Settings" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									disabled: verifying,
									onClick: onReverify,
									className: "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-800 dark:text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, {
										className: `h-3.5 w-3.5 ${verifying ? "animate-spin" : ""}`,
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Verifikasi Ulang Lokasi" : "Re-verify Location" })]
								})]
							}), evaluation.canAcknowledgeHardwareError && loc.granted && onContinueWithRecordedHardwareStatus && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: onContinueWithRecordedHardwareStatus,
								className: "inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-black/[0.14] dark:border-white/[0.14] bg-[var(--md-surface-container)] px-3.5 py-2 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50",
								children: /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: isId ? "Masuk Dashboard (Status GPS Tercatat Jujur)" : "Enter Dashboard (Honest GPS Status Recorded)" })
							})] })
						]
					})
				]
			})]
		})
	});
};
var RAW_COORD_PAIR_REGEX = /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/;
function sanitizeCityRegionLabel(rawLabel) {
	const clean = String(rawLabel ?? "").replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
	if (!clean || clean === "null" || RAW_COORD_PAIR_REGEX.test(clean)) return null;
	return clean;
}
function validateLocationFix(input) {
	const nowMs = typeof input.nowMs === "number" && Number.isFinite(input.nowMs) ? input.nowMs : Date.now();
	const precisionLevel = input.precisionLevel === "PRECISE" || input.precisionLevel === "APPROXIMATE" ? input.precisionLevel : "NONE";
	const lat = Number(input.latitude);
	const lon = Number(input.longitude);
	if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180 || Math.abs(lat) < 1e-4 && Math.abs(lon) < 1e-4) return {
		ok: false,
		source: "NONE",
		precisionLevel,
		errorCode: "INVALID_COORDINATES",
		errorMessage: "Koordinat lokasi dari perangkat tidak valid atau bernilai nol (0,0).",
		timestampMs: nowMs
	};
	const accuracyMeters = Number(input.accuracyMeters);
	if (!Number.isFinite(accuracyMeters) || accuracyMeters <= 0) return {
		ok: false,
		source: "NONE",
		precisionLevel,
		errorCode: "INVALID_COORDINATES",
		errorMessage: "Nilai akurasi lokasi tidak tersedia atau tidak valid.",
		timestampMs: nowMs
	};
	if (accuracyMeters > 2e3) return {
		ok: false,
		source: "NONE",
		precisionLevel,
		errorCode: "UNAVAILABLE",
		errorMessage: `Akurasi sinyal terlalu rendah (${Math.round(accuracyMeters)} m > batas 2000 m).`,
		timestampMs: nowMs
	};
	const ts = Number(input.timestampMs);
	const ageMs = Number.isFinite(ts) && ts > 0 ? Math.max(0, nowMs - ts) : Number.POSITIVE_INFINITY;
	if (!Number.isFinite(ageMs) || ageMs > 6e4) return {
		ok: false,
		source: "NONE",
		precisionLevel,
		errorCode: "STALE_LOCATION",
		errorMessage: "Lokasi yang dikembalikan merupakan cache lama (> 60 detik) dan ditolak.",
		timestampMs: nowMs
	};
	return {
		ok: true,
		source: input.source === "ANDROID_GPS" ? "ANDROID_GPS" : "BROWSER_GEOLOCATION",
		provider: String(input.provider || "gps"),
		precisionLevel,
		latitude: Number(lat.toFixed(6)),
		longitude: Number(lon.toFixed(6)),
		accuracyMeters: Math.round(accuracyMeters * 10) / 10,
		timestampMs: ts,
		ageMs,
		cityRegionLabel: sanitizeCityRegionLabel(input.cityRegionLabel)
	};
}
function normalizeNativeErrorCode(rawCode) {
	switch (String(rawCode ?? "").toUpperCase()) {
		case "PERMISSION_DENIED": return "PERMISSION_DENIED";
		case "PERMANENTLY_DENIED": return "PERMANENTLY_DENIED";
		case "GPS_DISABLED": return "GPS_DISABLED";
		case "TIMEOUT": return "TIMEOUT";
		case "STALE_LOCATION": return "STALE_LOCATION";
		case "INVALID_COORDINATES": return "INVALID_COORDINATES";
		case "UNSUPPORTED": return "UNSUPPORTED";
		default: return "UNAVAILABLE";
	}
}
async function captureOnDemandDeviceLocation(timeoutMs = 15e3) {
	if (typeof window !== "undefined" && typeof window.__CuyaraCoreSystemBridge?.requestOnDemandLocation === "function") {
		const raw = await requestNativeOnDemandLocationResult(timeoutMs);
		if (raw.ok !== true) return {
			ok: false,
			source: "NONE",
			precisionLevel: raw.precisionLevel === "PRECISE" || raw.precisionLevel === "APPROXIMATE" ? raw.precisionLevel : "NONE",
			errorCode: normalizeNativeErrorCode(raw.errorCode),
			errorMessage: typeof raw.errorMessage === "string" && raw.errorMessage.trim() ? raw.errorMessage : "Gagal mengambil lokasi perangkat Android.",
			timestampMs: typeof raw.timestampMs === "number" ? raw.timestampMs : Date.now()
		};
		return validateLocationFix({
			latitude: raw.latitude,
			longitude: raw.longitude,
			accuracyMeters: raw.accuracyMeters,
			timestampMs: raw.timestampMs,
			precisionLevel: raw.precisionLevel === "PRECISE" || raw.precisionLevel === "APPROXIMATE" ? raw.precisionLevel : "APPROXIMATE",
			source: "ANDROID_GPS",
			provider: typeof raw.provider === "string" ? raw.provider : "android_gps",
			cityRegionLabel: raw.cityRegionLabel
		});
	}
	if (typeof navigator === "undefined" || !navigator.geolocation) return {
		ok: false,
		source: "NONE",
		precisionLevel: "NONE",
		errorCode: "UNSUPPORTED",
		errorMessage: "Geolocation perangkat tidak didukung oleh browser/lingkungan ini.",
		timestampMs: Date.now()
	};
	const bounded = Math.max(5e3, Math.min(3e4, timeoutMs));
	return new Promise((resolve) => {
		navigator.geolocation.getCurrentPosition((pos) => {
			resolve(validateLocationFix({
				latitude: pos.coords.latitude,
				longitude: pos.coords.longitude,
				accuracyMeters: pos.coords.accuracy,
				timestampMs: pos.timestamp || Date.now(),
				precisionLevel: pos.coords.accuracy <= 100 ? "PRECISE" : "APPROXIMATE",
				source: "BROWSER_GEOLOCATION",
				provider: "browser_geolocation",
				cityRegionLabel: null
			}));
		}, (err) => {
			resolve({
				ok: false,
				source: "NONE",
				precisionLevel: "NONE",
				errorCode: err.code === 1 ? "PERMISSION_DENIED" : err.code === 3 ? "TIMEOUT" : "UNAVAILABLE",
				errorMessage: err.code === 1 ? "Izin lokasi ditolak di browser/perangkat." : err.code === 3 ? "Waktu pencarian sinyal lokasi perangkat habis (timeout)." : "Posisi perangkat tidak tersedia saat ini (GPS mati atau tidak ada sinyal).",
				timestampMs: Date.now()
			});
		}, {
			enableHighAccuracy: true,
			maximumAge: 0,
			timeout: bounded
		});
	});
}
function formatLocationCoordinates(latitude, longitude) {
	if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
	if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
	if (Math.abs(latitude) < 1e-4 && Math.abs(longitude) < 1e-4) return null;
	return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
}
function evaluateMandatoryLocationGate(params) {
	const { permissions, verifying, verifiedOnce, lastResult, acknowledgedHardwareFailure } = params;
	if (!permissions.isNativeAndroid) return {
		shouldBlockDashboard: false,
		phase: "GRANTED_VERIFIED",
		canRequestDialog: false,
		isPermanentlyDenied: false,
		canAcknowledgeHardwareError: false,
		titleId: "Lokasi Siap",
		titleEn: "Location Ready",
		messageId: "Mode Web/Preview tidak memerlukan izin lokasi Android.",
		messageEn: "Web/Preview mode does not require Android location permission."
	};
	const loc = permissions.location;
	if (!loc.granted) {
		const isPermDenied = loc.state === "PERMANENTLY_DENIED";
		const isDeniedOnce = loc.state === "DENIED";
		return {
			shouldBlockDashboard: true,
			phase: "PERMISSION_REQUIRED",
			canRequestDialog: !isPermDenied,
			isPermanentlyDenied: isPermDenied,
			canAcknowledgeHardwareError: false,
			titleId: isPermDenied ? "Izin Lokasi Ditolak Permanen" : isDeniedOnce ? "Izin Lokasi Wajib Diaktifkan" : "Izin Lokasi Perangkat Diperlukan",
			titleEn: isPermDenied ? "Location Permission Permanently Denied" : isDeniedOnce ? "Location Permission Required" : "Device Location Permission Required",
			messageId: isPermDenied ? "Android memblokir dialog izin aplikasi untuk CUYARA Core. Buka Pengaturan Aplikasi Android -> Izin -> Lokasi, lalu pilih \"Izinkan saat aplikasi digunakan\"." : isDeniedOnce ? "CUYARA Core mewajibkan izin lokasi Android untuk verifikasi perangkat dan notifikasi teknis developer (on-demand tanpa pelacakan latar belakang). Setujui izin untuk melanjutkan ke dashboard." : "Untuk membuka dashboard CUYARA Core, Anda wajib memberikan izin lokasi perangkat Android. Pengambilan lokasi bersifat on-demand (hanya saat verifikasi/koneksi) tanpa background tracking.",
			messageEn: isPermDenied ? "Android blocked the in-app permission prompt. Open Android App Settings -> Permissions -> Location and allow location access." : isDeniedOnce ? "CUYARA Core requires Android location permission for device verification and developer technical notifications (on-demand, no background tracking)." : "Android location permission is required before entering the CUYARA Core dashboard. Location is captured on-demand without background tracking."
		};
	}
	if (verifying || !verifiedOnce) return {
		shouldBlockDashboard: true,
		phase: "VERIFYING",
		canRequestDialog: false,
		isPermanentlyDenied: false,
		canAcknowledgeHardwareError: false,
		titleId: "Memverifikasi Status Lokasi Perangkat...",
		titleEn: "Verifying Device Location Status...",
		messageId: "Izin lokasi sudah aktif. Sistem sedang memverifikasi status GPS dan wilayah perangkat sebelum membuka dashboard.",
		messageEn: "Location permission is granted. Verifying GPS availability and region status before opening dashboard."
	};
	if (lastResult && !lastResult.ok && !acknowledgedHardwareFailure) {
		const code = lastResult.errorCode;
		if (code === "PERMISSION_DENIED" || code === "PERMANENTLY_DENIED") return {
			shouldBlockDashboard: true,
			phase: "PERMISSION_REQUIRED",
			canRequestDialog: code !== "PERMANENTLY_DENIED",
			isPermanentlyDenied: code === "PERMANENTLY_DENIED",
			canAcknowledgeHardwareError: false,
			titleId: code === "PERMANENTLY_DENIED" ? "Izin Lokasi Ditolak Permanen" : "Izin Lokasi Belum Aktif",
			titleEn: code === "PERMANENTLY_DENIED" ? "Location Permission Permanently Denied" : "Location Permission Not Active",
			messageId: lastResult.errorMessage,
			messageEn: lastResult.errorMessage
		};
		return {
			shouldBlockDashboard: true,
			phase: "GPS_ATTENTION_REQUIRED",
			canRequestDialog: false,
			isPermanentlyDenied: false,
			canAcknowledgeHardwareError: true,
			titleId: code === "GPS_DISABLED" ? "GPS / Layanan Lokasi Perangkat Mati" : code === "TIMEOUT" ? "Pengambilan Sinyal GPS Timeout" : "Lokasi Perangkat Tidak Tersedia",
			titleEn: code === "GPS_DISABLED" ? "Device GPS / Location Service Disabled" : code === "TIMEOUT" ? "GPS Signal Acquisition Timed Out" : "Device Location Unavailable",
			messageId: lastResult.errorMessage,
			messageEn: lastResult.errorMessage
		};
	}
	return {
		shouldBlockDashboard: false,
		phase: "GRANTED_VERIFIED",
		canRequestDialog: false,
		isPermanentlyDenied: false,
		canAcknowledgeHardwareError: false,
		titleId: "Izin & Lokasi Terverifikasi",
		titleEn: "Permission & Location Verified",
		messageId: "Izin lokasi aktif dan status lokasi perangkat telah terverifikasi.",
		messageEn: "Location permission is granted and device location status is verified."
	};
}
async function syncMandatoryDeviceLocationToBackend(resultOrFix, options) {
	setNativeLocationOptIn(true);
	if (!resultOrFix.ok) {
		const isPermError = resultOrFix.errorCode === "PERMISSION_DENIED" || resultOrFix.errorCode === "PERMANENTLY_DENIED";
		await controlApiClient.updateDeviceContext({
			locationOptInEnabled: true,
			locationPermissionGranted: isPermError ? false : Boolean(options?.permissionGranted),
			locationLabel: "Lokasi tidak tersedia",
			locationCoordinates: null,
			locationStatus: resultOrFix.errorCode,
			locationStatusDetail: resultOrFix.errorMessage,
			source: "NONE"
		});
		return;
	}
	const coordinates = formatLocationCoordinates(resultOrFix.latitude, resultOrFix.longitude);
	const cleanLabel = sanitizeCityRegionLabel(resultOrFix.cityRegionLabel);
	await controlApiClient.updateDeviceContext({
		locationOptInEnabled: true,
		locationPermissionGranted: true,
		locationLabel: cleanLabel ?? "Lokasi tidak tersedia",
		locationCoordinates: coordinates,
		locationStatus: cleanLabel ? "AVAILABLE" : "GEOCODING_FAILED",
		locationStatusDetail: cleanLabel ? null : "Geocoding gagal atau perangkat offline saat menerjemahkan nama wilayah/alamat",
		source: resultOrFix.source === "ANDROID_GPS" ? "ANDROID_GEOCODER" : "WEB_PREVIEW"
	});
}
async function syncPermissionDeniedToBackend(permanentlyDenied) {
	setNativeLocationOptIn(true);
	await controlApiClient.updateDeviceContext({
		locationOptInEnabled: true,
		locationPermissionGranted: false,
		locationLabel: "Lokasi tidak tersedia",
		locationCoordinates: null,
		locationStatus: permanentlyDenied ? "PERMANENTLY_DENIED" : "PERMISSION_DENIED",
		locationStatusDetail: permanentlyDenied ? "Izin lokasi Android ditolak permanen oleh pengguna." : "Izin lokasi Android belum diberikan atau dicabut.",
		source: "NONE"
	});
}
function openDeviceLocationSettings() {
	openNativeLocationSourceSettings();
}
/**
* Verifikasi lokasi wajib saat aktivasi / pembukaan dashboard:
* sinkronkan izin Android real-time tanpa memalsukan izin, lalu ambil lokasi on-demand
* dan simpan hasil atau alasan kegagalan yang jujur ke backend.
*/
async function verifyMandatoryLocationAndSync(timeoutMs = 15e3) {
	setNativeLocationOptIn(true);
	const perms = readAppPermissionsStatus();
	if (perms.isNativeAndroid && !perms.location.granted) {
		const isPermDenied = perms.location.state === "PERMANENTLY_DENIED";
		const fail = {
			ok: false,
			source: "NONE",
			precisionLevel: "NONE",
			errorCode: isPermDenied ? "PERMANENTLY_DENIED" : "PERMISSION_DENIED",
			errorMessage: isPermDenied ? "Izin lokasi ditolak permanen. Buka Pengaturan Aplikasi Android untuk mengaktifkan Lokasi." : "Izin lokasi Android belum diberikan atau dicabut.",
			timestampMs: Date.now()
		};
		await syncMandatoryDeviceLocationToBackend(fail, { permissionGranted: false });
		return fail;
	}
	const result = await captureOnDemandDeviceLocation(timeoutMs);
	const latestPerms = readAppPermissionsStatus();
	try {
		await syncMandatoryDeviceLocationToBackend(result, { permissionGranted: latestPerms.isNativeAndroid ? latestPerms.location.granted : result.ok || result.errorCode !== "PERMISSION_DENIED" && result.errorCode !== "PERMANENTLY_DENIED" });
	} catch {}
	return result;
}
// src/core/navigationRecovery.ts
var LazyChunkLoadError = class extends Error {
	constructor(message, exportName, attempts, cause) {
		super(message, cause !== void 0 ? { cause } : void 0);
		this.name = "LazyChunkLoadError";
		this.exportName = exportName;
		this.attempts = attempts;
	}
};
async function loadNamedModuleWithRetry(loader, exportName, options) {
	const maxRetries = Math.max(0, Math.floor(options?.maxRetries ?? 2));
	const retryDelayMs = Math.max(0, Math.floor(options?.retryDelayMs ?? 180));
	const timeoutMs = Math.max(250, Math.floor(options?.timeoutMs ?? 12e3));
	let lastError;
	for (let attempt = 1; attempt <= maxRetries + 1; attempt += 1) try {
		const exported = (await new Promise((resolve, reject) => {
			let settled = false;
			const timer = setTimeout(() => {
				if (settled) return;
				settled = true;
				reject(/* @__PURE__ */ new Error(`Batas waktu pemuatan modul "${String(exportName)}" habis (${timeoutMs}ms).`));
			}, timeoutMs);
			Promise.resolve().then(() => loader()).then((loaded) => {
				if (settled) return;
				settled = true;
				clearTimeout(timer);
				resolve(loaded);
			}, (err) => {
				if (settled) return;
				settled = true;
				clearTimeout(timer);
				reject(err);
			});
		}))?.[exportName];
		if (!exported) throw new Error(`Ekspor komponen "${String(exportName)}" tidak ditemukan di modul.`);
		return { default: exported };
	} catch (err) {
		lastError = err;
		if (attempt <= maxRetries && retryDelayMs > 0) await new Promise((resolve) => setTimeout(resolve, retryDelayMs * attempt));
	}
	throw new LazyChunkLoadError(lastError instanceof Error && lastError.message ? lastError.message : `Gagal memuat modul "${String(exportName)}".`, String(exportName), maxRetries + 1, lastError);
}
/**
* Creates a React.lazy wrapper that automatically retries transient dynamic import failures
* and clears its internal lazy cache on terminal failure so subsequent ErrorBoundary resets
* or menu switches can recover cleanly instead of getting stuck on a cached rejection.
*/
function createRetryableLazyComponent(loader, exportName, options) {
	let cachedLazy = null;
	const ensureLazy = () => {
		if (!cachedLazy) cachedLazy = import_react.lazy(async () => {
			try {
				return { default: (await loadNamedModuleWithRetry(loader, exportName, options)).default };
			} catch (err) {
				cachedLazy = null;
				throw err;
			}
		});
		return cachedLazy;
	};
	function RetryableLazyBoundaryWrapper(props) {
		const LazyComp = ensureLazy();
		return import_react.createElement(LazyComp, props ?? {});
	}
	RetryableLazyBoundaryWrapper.displayName = `RetryableLazy(${String(exportName)})`;
	return RetryableLazyBoundaryWrapper;
}
function computeNextNavigationState(input) {
	const nextTab = input.nextQrInitialTab !== void 0 ? input.nextQrInitialTab : input.targetSection === "qr-pdf-tools" ? input.currentQrInitialTab : void 0;
	return {
		activeSection: input.targetSection,
		navEpoch: input.currentEpoch + 1,
		mobileNavOpen: false,
		clearPendingRiskyAction: true,
		qrToolsInitialTab: nextTab
	};
}
// \0vite/preload-helper.js
var scriptRel = "modulepreload";
var assetsURL = function(dep, importerUrl) {
	return new URL(dep, importerUrl).href;
};
var seen = {};
var failedCssLinks = {};
var isCssPreloadUrl = function isCssPreloadUrl(url) {
	return url.pathname.endsWith(".css");
};
var preloadOnce = function preloadOnce(seen, href, preload) {
	if (href in seen) return seen[href];
	const promise = preload();
	if (!promise) {
		seen[href] = void 0;
		return;
	}
	const preloadPromise = promise.then(() => {
		seen[href] = void 0;
	}, (err) => {
		delete seen[href];
		throw err;
	});
	seen[href] = preloadPromise;
	return preloadPromise;
};
var __vitePreload = function preload(baseModule, deps, importerUrl) {
	let promise = Promise.resolve();
	if (deps && deps.length > 0) {
		let preloadedHrefs;
		const cspNonceMeta = document.querySelector("meta[property=csp-nonce]");
		const cspNonce = cspNonceMeta?.nonce || cspNonceMeta?.getAttribute("nonce");
		function allSettled(promises) {
			return Promise.all(promises.map((p) => Promise.resolve(p).then((value) => ({
				status: "fulfilled",
				value
			}), (reason) => ({
				status: "rejected",
				reason
			}))));
		}
		function importMetaResolve(specifier) {
			if (import.meta.resolve) return new URL(import.meta.resolve(specifier));
			return new URL(
				specifier,
				/** #__KEEP__ */
				import.meta.url
			);
		}
		promise = allSettled(deps.map((depString) => {
			depString = assetsURL(depString, importerUrl);
			const dep = importMetaResolve(depString);
			const isCss = isCssPreloadUrl(dep);
			return preloadOnce(seen, dep.href, () => {
				if (preloadedHrefs === void 0) {
					preloadedHrefs = {
						all: /* @__PURE__ */ new Set(),
						styles: /* @__PURE__ */ new Set()
					};
					const links = document.getElementsByTagName("link");
					for (let i = links.length - 1; i >= 0; i--) {
						const link = links[i];
						preloadedHrefs.all.add(link.href);
						if (link.rel === "stylesheet") preloadedHrefs.styles.add(link.href);
					}
				}
				const preloadedHrefSet = isCss ? preloadedHrefs.styles : preloadedHrefs.all;
				const failedCssLink = isCss ? failedCssLinks[dep.href] : void 0;
				if (!failedCssLink && preloadedHrefSet.has(dep.href)) return;
				const link = document.createElement("link");
				link.rel = isCss ? "stylesheet" : scriptRel;
				if (!isCss) link.as = "script";
				link.crossOrigin = "";
				link.href = dep.href;
				if (cspNonce) link.setAttribute("nonce", cspNonce);
				if (failedCssLink) delete failedCssLinks[dep.href];
				if (failedCssLink?.isConnected) failedCssLink.replaceWith(link);
				else document.head.appendChild(link);
				if (isCss) return new Promise((res, rej) => {
					const handleSettle = (e) => {
						link.removeEventListener("load", handleSettle);
						link.removeEventListener("error", handleSettle);
						if (e.type === "error") {
							failedCssLinks[dep.href] = link;
							rej(/* @__PURE__ */ new Error(`Unable to preload CSS for ${dep}`));
						} else res(e);
					};
					link.addEventListener("load", handleSettle);
					link.addEventListener("error", handleSettle);
				});
			});
		}).filter((p) => p !== void 0));
	}
	function handlePreloadError(err) {
		const e = new Event("vite:preloadError", { cancelable: true });
		e.payload = err;
		window.dispatchEvent(e);
		if (!e.defaultPrevented) throw err;
	}
	return promise.then((res) => {
		for (const item of res || []) {
			if (item.status !== "rejected") continue;
			handlePreloadError(item.reason);
		}
		return baseModule().catch(handlePreloadError);
	});
};
// src/App.tsx
var lazyNamed = createRetryableLazyComponent;
var PairingSessionView = lazyNamed(() => __vitePreload(() => import("./PairingSessionView-B4x38Igq.js"), __vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11]), import.meta.url), "PairingSessionView");
var BotFeaturesView = lazyNamed(() => __vitePreload(() => import("./BotFeaturesView-CWlU_8Po.js"), __vite__mapDeps([12,1,2,13,14,4,15,16,17,11,18,6,19,7,20,21,22,23,24,10,25,26,27]), import.meta.url), "BotFeaturesView");
var ListsFilterView = lazyNamed(() => __vitePreload(() => import("./ListsFilterView-DkE-sJBU.js"), __vite__mapDeps([28,1,2,29,4,19,6]), import.meta.url), "ListsFilterView");
var PostStoryView = lazyNamed(() => __vitePreload(() => import("./PostStoryView-DXfMaSPP.js"), __vite__mapDeps([30,1,2,4,31,32,33,26,7,16,9]), import.meta.url), "PostStoryView");
var ContactsMediaView = lazyNamed(() => __vitePreload(() => import("./ContactsMediaView-DYFBkO_Z.js"), __vite__mapDeps([34,1,2,35,15,4,36,16,37,31,38,11,39,29,32,9]), import.meta.url), "ContactsMediaView");
var LogsBridgeView = lazyNamed(() => __vitePreload(() => import("./LogsBridgeView-WTiz4avg.js"), __vite__mapDeps([40,1,2,6,4,41,27,15,42,43,16]), import.meta.url), "LogsBridgeView");
var DependenciesDocsView = lazyNamed(() => __vitePreload(() => import("./DependenciesDocsView-gq-Qj3tE.js"), __vite__mapDeps([44,1,2,45,38,4,46,7,16]), import.meta.url), "DependenciesDocsView");
var GitHubPage = lazyNamed(() => __vitePreload(() => import("./GitHubPage-h0ggqSmW.js"), __vite__mapDeps([47,1,2,46,45,38,4,7,48,20]), import.meta.url), "GitHubPage");
var AboutView = lazyNamed(() => __vitePreload(() => import("./AboutView-1j8f2yOg.js"), __vite__mapDeps([49,1,2,50,4,16]), import.meta.url), "AboutView");
var PluginEcosystemView = lazyNamed(() => __vitePreload(() => import("./PluginEcosystemView-CNHUB9ub.js"), __vite__mapDeps([51,1,2,35,4,16,50,21,22,6,52]), import.meta.url), "PluginEcosystemView");
var AutomationStudioView = lazyNamed(() => __vitePreload(() => import("./AutomationStudioView-CdYk-DJA.js"), __vite__mapDeps([53,1,2,16,4,10,19,6,52,43,41,26]), import.meta.url), "AutomationStudioView");
var ControlRoutingView = lazyNamed(() => __vitePreload(() => import("./ControlRoutingView-D_KawA2r.js"), __vite__mapDeps([54,1,2,55,16,4,11,56,19,6,9,52,29]), import.meta.url), "ControlRoutingView");
var PrivateChatForwarderPanel = lazyNamed(() => __vitePreload(() => import("./PrivateChatForwarderPanel-BUUXCASF.js"), __vite__mapDeps([55,1,2,16,4,11,56,19,6,9,52]), import.meta.url), "PrivateChatForwarderPanel");
var SchedulerBroadcastView = lazyNamed(() => __vitePreload(() => import("./SchedulerBroadcastView-D1QOoBSE.js"), __vite__mapDeps([57,1,2,4,16,37,42,56,6,26,52]), import.meta.url), "SchedulerBroadcastView");
var QrPdfAiToolsView = lazyNamed(() => __vitePreload(() => import("./QrPdfAiToolsView-YKuKXZtu.js"), __vite__mapDeps([58,1,2,35,13,43,4,16,3,59,25,6,26,52]), import.meta.url), "QrPdfAiToolsView");
var SystemControlView = lazyNamed(() => __vitePreload(() => import("./SystemControlView-qTXu9wls.js"), __vite__mapDeps([60,1,2,35,7,4,16,25,59,26,3,6,48,52,24,10,31,9,14,61]), import.meta.url), "SystemControlView");
var MultiBotView = lazyNamed(() => __vitePreload(() => import("./MultiBotView-t0UhR_Hu.js"), __vite__mapDeps([62,1,2,16,4,63,21,19,3,5,6,52]), import.meta.url), "MultiBotView");
var BusinessStoreView = lazyNamed(() => __vitePreload(() => import("./BusinessStoreView-BrT0ADx3.js"), __vite__mapDeps([64,1,2,7,4,24,16,63,19,6,26,35,65,37,48,61,23,17,25]), import.meta.url), "BusinessStoreView");
var PaymentSettingsView = lazyNamed(() => __vitePreload(() => import("./PaymentSettingsView-BdMkJlv4.js"), __vite__mapDeps([66,1,2,35,7,4,16,19,3,6,26,18,52]), import.meta.url), "PaymentSettingsView");
var PersonalReminderTodoView = lazyNamed(() => __vitePreload(() => import("./PersonalReminderTodoView-l3Spwtpz.js"), __vite__mapDeps([67,1,2,16,4,10,11,56,19,14,5,6,9,52]), import.meta.url), "PersonalReminderTodoView");
var PersonalVaultView = lazyNamed(() => __vitePreload(() => import("./PersonalVaultView-Dbme3vhF.js"), __vite__mapDeps([68,1,2,23,4,16,37,8,31,11,33,39,56,19,29,6,26,32,9,52]), import.meta.url), "PersonalVaultView");
var StudentWorkspaceView = lazyNamed(() => __vitePreload(() => import("./StudentWorkspaceView-C50xb-Z5.js"), __vite__mapDeps([69,1,2,4,16,10,37,22,18,7,26,36,42,19,6,29,23,65,52]), import.meta.url), "StudentWorkspaceView");
var NAV_ITEM_DEFINITIONS = [
	{
		id: "dashboard",
		icon: LayoutDashboard,
		group: "CORE"
	},
	{
		id: "bots",
		icon: Bot,
		group: "CORE"
	},
	{
		id: "pairing",
		icon: QrCode,
		group: "CORE"
	},
	{
		id: "features",
		icon: SlidersVertical,
		group: "CORE"
	},
	{
		id: "lists",
		icon: ShieldBan,
		group: "CORE"
	},
	{
		id: "post-story",
		icon: Send,
		group: "CORE"
	},
	{
		id: "contacts",
		icon: Users,
		group: "CORE"
	},
	{
		id: "scheduler-broadcast",
		icon: CalendarClock,
		group: "PERSONAL"
	},
	{
		id: "personal-reminders",
		icon: AlarmClock,
		group: "PERSONAL"
	},
	{
		id: "personal-vault",
		icon: FolderArchive,
		group: "PERSONAL"
	},
	{
		id: "plugins-ecosystem",
		icon: Blocks,
		group: "STUDIO"
	},
	{
		id: "business-store",
		icon: Store,
		group: "STUDIO"
	},
	{
		id: "payment-settings",
		icon: CreditCard,
		group: "STUDIO"
	},
	{
		id: "automation-studio",
		icon: Workflow,
		group: "STUDIO"
	},
	{
		id: "routing-control",
		icon: GitBranch,
		group: "STUDIO"
	},
	{
		id: "private-forwarder",
		icon: Forward,
		group: "STUDIO"
	},
	{
		id: "qr-pdf-tools",
		icon: FilePlus2,
		group: "STUDIO"
	},
	{
		id: "student-workspace",
		icon: GraduationCap,
		group: "STUDIO"
	},
	{
		id: "system-control",
		icon: Cpu,
		group: "SYSTEM"
	},
	{
		id: "logs",
		icon: ScrollText,
		group: "SYSTEM"
	},
	{
		id: "architecture",
		icon: Package,
		group: "SYSTEM"
	},
	{
		id: "github",
		icon: GitHubGlyph,
		group: "SYSTEM"
	},
	{
		id: "about",
		icon: User,
		group: "SYSTEM"
	}
];
function getSafeLocalStorage() {
	if (typeof window === "undefined") return null;
	try {
		return window.localStorage ?? null;
	} catch {
		return null;
	}
}
function App() {
	const bridgeRef = import_react.useRef(null);
	if (!bridgeRef.current) bridgeRef.current = createBotRuntimeBridge();
	const { bridge, isMock, mockController } = bridgeRef.current;
	const reliabilityAdapterRef = import_react.useRef(null);
	if (!reliabilityAdapterRef.current) reliabilityAdapterRef.current = createSystemReliabilityBridge();
	const reliabilityAdapter = reliabilityAdapterRef.current;
	const [config, setConfig] = import_react.useState(DEFAULT_AUTOREADSTORY_CONFIG);
	const [info, setInfo] = import_react.useState(() => ({
		isMock,
		runtimeLabel: isMock ? "MOCK ADAPTER (UI Preview · Bukan Koneksi WhatsApp Sungguhan)" : "Node.js Backend · @whiskeysockets/baileys 7.0.2",
		runtimeEnvironment: isMock ? "MOCK_PREVIEW" : "NODE_BACKEND",
		sourceRepository: AUTOREADSTORY_SOURCE_REPO,
		connectionState: "DISCONNECTED",
		connectedPhone: null,
		connectedName: null,
		connectedJid: null,
		sessionExists: false,
		sessionDirectory: "data/auth_info_baileys",
		lastQrData: null,
		lastPairingCode: null,
		lastUpdatedAtMs: Date.now(),
		lastError: null,
		stats: {
			storiesRead: 0,
			storiesLiked: 0,
			mediaDownloaded: 0,
			viewOnceCaptured: 0,
			callsRejected: 0,
			groupKicks: 0,
			storiesPosted: 0,
			messagesIn: 0,
			messagesOut: 0
		}
	}));
	const [qrData, setQrData] = import_react.useState(null);
	const [contacts, setContacts] = import_react.useState([]);
	const [capturedMedia, setCapturedMedia] = import_react.useState([]);
	const [plugins, setPlugins] = import_react.useState(null);
	const [logs, setLogs] = import_react.useState(() => mockController ? mockController.getInitialLogs() : []);
	const [botsSnapshot, setBotsSnapshot] = import_react.useState(null);
	const [activeBotId, setActiveBotId] = import_react.useState("default");
	const activeBotIdRef = import_react.useRef("default");
	const [reliabilitySnap, setReliabilitySnap] = import_react.useState(() => backendReliability.getSnapshot());
	const [backendReachable, setBackendReachable] = import_react.useState(() => backendReliability.getSnapshot().reachable);
	const [retryingBackend, setRetryingBackend] = import_react.useState(false);
	const [wsConnected, setWsConnected] = import_react.useState(false);
	const [systemMonitor, setSystemMonitor] = import_react.useState(null);
	const [analyticsSnapshot, setAnalyticsSnapshot] = import_react.useState(null);
	const [pluginRegistry, setPluginRegistry] = import_react.useState(null);
	const [pluginRegistryState, setPluginRegistryState] = import_react.useState(() => createInitialPluginRegistryLoadState());
	const pluginRegistryAbortRef = import_react.useRef(null);
	const [corePrefs, setCorePrefs] = import_react.useState(() => loadCorePreferences());
	const logRetentionLimitRef = import_react.useRef(corePrefs.logRetentionLimit);
	import_react.useEffect(() => {
		logRetentionLimitRef.current = corePrefs.logRetentionLimit;
	}, [corePrefs.logRetentionLimit]);
	import_react.useEffect(() => {
		applyThemePreferencesToDocument(corePrefs);
	}, [
		corePrefs.themeMode,
		corePrefs.materialYouSeed,
		corePrefs.glassBlurIntensity,
		corePrefs.ambientLightingIntensity
	]);
	const [technicalDrawerOpen, setTechnicalDrawerOpen] = import_react.useState(false);
	const [technicalDrawerTab, setTechnicalDrawerTab] = import_react.useState(() => loadCorePreferences().technicalDrawerDefaultTab);
	const [systemControlTab, setSystemControlTab] = import_react.useState("monitor");
	const [pendingRiskyAction, setPendingRiskyAction] = import_react.useState(null);
	const [busy, setBusy] = import_react.useState(false);
	const [infoHydrated, setInfoHydrated] = import_react.useState(() => isMock);
	const [actionFeedback, setActionFeedback] = import_react.useState(null);
	const [activeSection, setActiveSection] = import_react.useState("dashboard");
	const [navEpoch, setNavEpoch] = import_react.useState(0);
	const [qrToolsInitialTab, setQrToolsInitialTab] = import_react.useState(void 0);
	const activeSectionRef = import_react.useRef("dashboard");
	activeSectionRef.current = activeSection;
	const qrToolsInitialTabRef = import_react.useRef(qrToolsInitialTab);
	qrToolsInitialTabRef.current = qrToolsInitialTab;
	const navEpochRef = import_react.useRef(0);
	navEpochRef.current = navEpoch;
	const emptyBotsRedirectAppliedRef = import_react.useRef(false);
	const navigateToSection = import_react.useCallback((targetSection, options) => {
		const next = computeNextNavigationState({
			currentSection: activeSectionRef.current,
			targetSection,
			currentEpoch: navEpochRef.current,
			currentQrInitialTab: qrToolsInitialTabRef.current,
			nextQrInitialTab: options?.qrToolsTab
		});
		setActiveSection(next.activeSection);
		setNavEpoch(next.navEpoch);
		setMobileNavOpen(next.mobileNavOpen);
		setQrToolsInitialTab(next.qrToolsInitialTab);
		if (next.clearPendingRiskyAction) setPendingRiskyAction(null);
		if (typeof window !== "undefined" && typeof window.scrollTo === "function") try {
			window.scrollTo({
				top: 0,
				behavior: "auto"
			});
		} catch {}
	}, []);
	const handleOpenGlobalAiSettings = import_react.useCallback(() => {
		navigateToSection("qr-pdf-tools", { qrToolsTab: "ai" });
	}, [navigateToSection]);
	const handleUpdateCorePrefs = import_react.useCallback((patch) => {
		setCorePrefs(saveCorePreferences(patch));
	}, []);
	const handleResetCorePrefs = import_react.useCallback(() => {
		setCorePrefs(resetCorePreferences());
	}, []);
	const handleOpenTechnicalDrawer = import_react.useCallback((tab) => {
		setTechnicalDrawerTab(tab ?? corePrefs.technicalDrawerDefaultTab);
		setTechnicalDrawerOpen(true);
	}, [corePrefs.technicalDrawerDefaultTab]);
	const handleOpenSystemControlTab = import_react.useCallback((tab) => {
		setSystemControlTab(tab);
		navigateToSection("system-control");
	}, [navigateToSection]);
	const [pairingMode, setPairingMode] = import_react.useState("QR");
	const [pairingPhoneNumber, setPairingPhoneNumber] = import_react.useState("");
	const [mobileNavOpen, setMobileNavOpen] = import_react.useState(false);
	const [quickActionsOpen, setQuickActionsOpen] = import_react.useState(false);
	const mobileDrawerRef = import_react.useRef(null);
	const [splashDismissed, setSplashDismissed] = import_react.useState(() => {
		if (typeof window === "undefined") return true;
		return new URLSearchParams(window.location.search).get("autostart") === "1";
	});
	const [appReady, setAppReady] = import_react.useState(false);
	const [welcomeConfig, setWelcomeConfig] = import_react.useState(() => buildDefaultWelcomeConfig());
	const [welcomeConfigLoaded, setWelcomeConfigLoaded] = import_react.useState(false);
	const [welcomeOpen, setWelcomeOpen] = import_react.useState(false);
	const [releaseStatus, setReleaseStatus] = import_react.useState(null);
	const [updateModalOpen, setUpdateModalOpen] = import_react.useState(false);
	const [checkingUpdate, setCheckingUpdate] = import_react.useState(false);
	const autoPromptedUpdateRef = import_react.useRef(null);
	const [reliabilityStatus, setReliabilityStatus] = import_react.useState(() => reliabilityAdapter.getStatus());
	const [reliabilityOpen, setReliabilityOpen] = import_react.useState(false);
	const [reliabilityChecked, setReliabilityChecked] = import_react.useState(false);
	const [authStatus, setAuthStatus] = import_react.useState(null);
	const [authUser, setAuthUser] = import_react.useState(null);
	const [ownerSecurity, setOwnerSecurity] = import_react.useState(null);
	const [lanTokenError, setLanTokenError] = import_react.useState(null);
	const [remoteTokenError, setRemoteTokenError] = import_react.useState(null);
	const [reauthModalOpen, setReauthModalOpen] = import_react.useState(false);
	const [reauthReason, setReauthReason] = import_react.useState(null);
	const [authChecking, setAuthChecking] = import_react.useState(() => !isMock);
	const [localRuntimeStatus, setLocalRuntimeStatus] = import_react.useState(() => getLocalRuntimeStatus());
	const [adminUsersOpen, setAdminUsersOpen] = import_react.useState(false);
	const [onboardingOpen, setOnboardingOpen] = import_react.useState(false);
	const [pairingRedirectNotice, setPairingRedirectNotice] = import_react.useState(null);
	const [pairingSuccessNotice, setPairingSuccessNotice] = import_react.useState(null);
	const installedAppInfo = import_react.useMemo(() => getInstalledAppVersionInfo(), []);
	const prevConnectionStateRef = import_react.useRef(info.connectionState);
	const [, setMediaTicketVersion] = import_react.useState(0);
	const autoOpenedWelcomeRef = import_react.useRef(false);
	const autoCheckedReliabilityRef = import_react.useRef(false);
	const [appPermissions, setAppPermissions] = import_react.useState(() => readAppPermissionsStatus());
	const [locationVerifying, setLocationVerifying] = import_react.useState(false);
	const [locationVerifiedOnce, setLocationVerifiedOnce] = import_react.useState(false);
	const [lastLocationResult, setLastLocationResult] = import_react.useState(null);
	const [acknowledgedLocationHwError, setAcknowledgedLocationHwError] = import_react.useState(false);
	const locationVerifyInFlightRef = import_react.useRef(false);
	const lastSyncedDeniedStateRef = import_react.useRef(null);
	const lastSyncedBackendResultRef = import_react.useRef(null);
	const [navSearchQuery, setNavSearchQuery] = import_react.useState("");
	import_react.useEffect(() => {
		if (typeof window !== "undefined" && window.localStorage) try {
			window.localStorage.removeItem("cuyara_console_state_v1");
		} catch {}
	}, []);
	const handleCheckForUpdates = import_react.useCallback(async (openIfFound = false) => {
		setCheckingUpdate(true);
		try {
			const [releaseRes, nextWelcome] = await Promise.all([checkLatestGitHubRelease(), loadGitHubWelcomeConfig()]);
			const merged = mergeVersionWithWelcomeFallback(releaseRes, nextWelcome.latestAppVersion, releaseRes.currentVersion, nextWelcome.latestAppVersionCode);
			setWelcomeConfig(nextWelcome);
			setReleaseStatus(merged);
			setWelcomeConfigLoaded(true);
			if (openIfFound && merged.hasUpdate) setUpdateModalOpen(true);
		} finally {
			setCheckingUpdate(false);
		}
	}, []);
	import_react.useEffect(() => {
		handleCheckForUpdates(false);
		const intervalId = window.setInterval(() => {
			if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
			handleCheckForUpdates(false);
		}, 216e5);
		return () => window.clearInterval(intervalId);
	}, [handleCheckForUpdates]);
	import_react.useEffect(() => {
		if (!splashDismissed || !releaseStatus?.hasUpdate) return;
		const key = `${releaseStatus.latestVersion ?? ""}#${releaseStatus.latestVersionCode ?? 0}`;
		if (autoPromptedUpdateRef.current === key) return;
		if (!isReleaseSnoozed(getSafeLocalStorage(), releaseStatus)) {
			autoPromptedUpdateRef.current = key;
			setUpdateModalOpen(true);
		}
	}, [splashDismissed, releaseStatus]);
	import_react.useEffect(() => {
		const unsubscribe = reliabilityAdapter.subscribe((nextStatus) => {
			setReliabilityStatus(nextStatus);
			if (nextStatus.isNativeAndroid && !nextStatus.allRequiredReady && splashDismissed) setReliabilityOpen(true);
		});
		const unsubPermissions = subscribeAppPermissions((nextPerms) => {
			setAppPermissions(nextPerms);
		});
		const syncOnReturn = () => {
			reliabilityAdapter.refreshStatus?.();
			setAppPermissions(readAppPermissionsStatus());
		};
		const handleVisibilityChange = () => {
			if (typeof document !== "undefined" && document.visibilityState === "visible") syncOnReturn();
		};
		if (typeof window !== "undefined") window.addEventListener("focus", syncOnReturn);
		if (typeof document !== "undefined") document.addEventListener("visibilitychange", handleVisibilityChange);
		return () => {
			unsubscribe();
			unsubPermissions();
			if (typeof window !== "undefined") window.removeEventListener("focus", syncOnReturn);
			if (typeof document !== "undefined") document.removeEventListener("visibilitychange", handleVisibilityChange);
		};
	}, [reliabilityAdapter, splashDismissed]);
	const runMandatoryLocationVerification = import_react.useCallback(async () => {
		if (locationVerifyInFlightRef.current) return;
		const latestPerms = readAppPermissionsStatus();
		setAppPermissions(latestPerms);
		if (latestPerms.isNativeAndroid && !latestPerms.location.granted) {
			setLocationVerifiedOnce(false);
			setLastLocationResult(null);
			setAcknowledgedLocationHwError(false);
			return;
		}
		locationVerifyInFlightRef.current = true;
		setLocationVerifying(true);
		setAcknowledgedLocationHwError(false);
		try {
			const result = await verifyMandatoryLocationAndSync(1e4);
			setLastLocationResult(result);
			lastSyncedBackendResultRef.current = backendReachable ? result : null;
			setLocationVerifiedOnce(true);
		} catch {
			setLocationVerifiedOnce(true);
		} finally {
			locationVerifyInFlightRef.current = false;
			setLocationVerifying(false);
		}
	}, []);
	import_react.useEffect(() => {
		if (isMock || !appPermissions.isNativeAndroid) return;
		if (!appPermissions.location.granted) {
			setLocationVerifiedOnce(false);
			setLastLocationResult(null);
			setAcknowledgedLocationHwError(false);
			if (backendReachable && lastSyncedDeniedStateRef.current !== appPermissions.location.state) {
				lastSyncedDeniedStateRef.current = appPermissions.location.state;
				syncPermissionDeniedToBackend(appPermissions.location.state === "PERMANENTLY_DENIED").catch(() => void 0);
			}
			return;
		}
		lastSyncedDeniedStateRef.current = null;
		if (splashDismissed && !locationVerifiedOnce && !locationVerifyInFlightRef.current) runMandatoryLocationVerification();
		else if (backendReachable && locationVerifiedOnce && lastLocationResult && lastSyncedBackendResultRef.current !== lastLocationResult) {
			lastSyncedBackendResultRef.current = lastLocationResult;
			syncMandatoryDeviceLocationToBackend(lastLocationResult, { permissionGranted: true }).catch(() => {
				lastSyncedBackendResultRef.current = null;
			});
		}
	}, [
		isMock,
		appPermissions,
		backendReachable,
		splashDismissed,
		locationVerifiedOnce,
		lastLocationResult,
		runMandatoryLocationVerification
	]);
	import_react.useEffect(() => {
		return backendReliability.subscribe((snap) => {
			setReliabilitySnap(snap);
			setBackendReachable(snap.reachable);
		});
	}, []);
	const refreshAuthStatus = import_react.useCallback(async () => {
		setLocalRuntimeStatus(getLocalRuntimeStatus());
		if (isMock || !(bridge instanceof WebBackendBotBridge)) {
			backendReliability.markReady();
			setAuthChecking(false);
			return;
		}
		setAuthChecking(true);
		const localEmbedded = isLocalEmbeddedAndroidMode();
		const waitResult = await backendReliability.waitForReady({
			timeoutMs: localEmbedded ? 8e3 : 3e3,
			forceProbe: true
		});
		setLocalRuntimeStatus(getLocalRuntimeStatus());
		if (!waitResult.ok) {
			setAuthStatus(null);
			setAuthChecking(false);
			return;
		}
		try {
			const [status, ownerSec] = await Promise.all([controlApiClient.getAuthStatus(), controlApiClient.getOwnerSecurityStatus().catch(() => null)]);
			setLanTokenError(null);
			setRemoteTokenError(null);
			setAuthStatus(status);
			setAuthUser(status.user ?? null);
			if (ownerSec) setOwnerSecurity(ownerSec);
			backendReliability.markReady();
			if (status.user) await ensureMediaTicket(activeBotIdRef.current, { allowCookieSession: true });
			if ((status.user || ownerSec?.isRemoteClient || ownerSec?.isLanClient) && !ownerSec?.locked && bridge instanceof WebBackendBotBridge && !bridge.isWsConnected()) bridge.reconnectRealtime();
		} catch (err) {
			const typedErr = err;
			if (typedErr?.code === "DASHBOARD_TOKEN_REQUIRED") {
				backendReliability.markReady();
				setLanTokenError(typedErr.message || "Token Local Web Dashboard diperlukan atau sudah kedaluwarsa.");
			} else if (typedErr?.code === "REMOTE_TOKEN_REQUIRED" || typedErr?.code === "REMOTE_TOKEN_INVALID") {
				backendReliability.markReady();
				setRemoteTokenError(typedErr.message || "Token perangkat remote diperlukan, kedaluwarsa, atau telah dicabut.");
			} else setAuthStatus(null);
		} finally {
			setAuthChecking(false);
		}
	}, [bridge, isMock]);
	const lastManualRestartClickRef = import_react.useRef(0);
	const handleRestartLocalRuntime = import_react.useCallback(() => {
		const now = Date.now();
		if (now - lastManualRestartClickRef.current < 2e3 || backendReliability.getSnapshot().lifecycleState === "RESTARTING") return;
		lastManualRestartClickRef.current = now;
		const sys = window.__CuyaraCoreSystemBridge;
		backendReliability.markRestarting("Memulai ulang runtime Node.js lokal atas permintaan pengguna.");
		sys?.restartLocalRuntime?.();
		setLocalRuntimeStatus(getLocalRuntimeStatus());
		window.setTimeout(() => {
			refreshAuthStatus();
		}, 1500);
	}, [refreshAuthStatus]);
	import_react.useEffect(() => {
		refreshAuthStatus();
	}, [refreshAuthStatus]);
	import_react.useEffect(() => {
		if (typeof window === "undefined") return;
		const unsubLocalStatus = onLocalRuntimeStatusChange((next) => {
			setLocalRuntimeStatus(next);
		});
		const win = window;
		const prev = win.__cuyaraOnLocalRuntimeChanged;
		win.__cuyaraOnLocalRuntimeChanged = (rawStatus) => {
			prev?.(rawStatus);
			const normalized = updateLocalRuntimeStatusFromEvent(rawStatus);
			if (normalized) {
				setLocalRuntimeStatus(normalized);
				if (normalized.state === "LISTENING" && normalized.port > 0) {
					refreshAuthStatus();
					if (bridge instanceof WebBackendBotBridge) bridge.reconnectRealtime();
				}
			}
		};
		return () => {
			unsubLocalStatus();
			win.__cuyaraOnLocalRuntimeChanged = prev;
		};
	}, [bridge, refreshAuthStatus]);
	import_react.useEffect(() => {
		const unsubUnauth = onUnauthorized(() => {
			setAuthUser(null);
			setAuthStatus((prev) => prev ? {
				...prev,
				authEnforced: true,
				user: null
			} : prev);
		});
		const unsubOwnerLocked = onOwnerLocked(() => {
			setOwnerSecurity((prev) => prev ? {
				...prev,
				locked: true,
				unlocked: false,
				reauthValid: false
			} : prev);
		});
		const unsubReauth = onOwnerReauthRequired((msg) => {
			setReauthReason(msg || null);
			setReauthModalOpen(true);
		});
		const unsubLanToken = onDashboardTokenInvalid((msg) => {
			setLanTokenError(msg || "Token Local Web Dashboard kedaluwarsa atau telah dicabut.");
		});
		const unsubRemoteToken = onRemoteTokenInvalid((msg) => {
			setRemoteTokenError(msg || "Token perangkat remote kedaluwarsa atau telah dicabut.");
		});
		const unsubTicket = onMediaTicketChange(() => {
			setMediaTicketVersion((v) => v + 1);
		});
		return () => {
			unsubUnauth();
			unsubOwnerLocked();
			unsubReauth();
			unsubLanToken();
			unsubRemoteToken();
			unsubTicket();
		};
	}, []);
	const closeMobileNav = import_react.useCallback(() => setMobileNavOpen(false), []);
	useDialogAccessibility({
		open: mobileNavOpen,
		onClose: closeMobileNav,
		containerRef: mobileDrawerRef
	});
	import_react.useEffect(() => {
		if (isMock || !ownerSecurity?.isRemoteClient || !ownerSecurity.remoteTokenExpiresAtMs || ownerSecurity.locked) return;
		const remainingMs = ownerSecurity.remoteTokenExpiresAtMs - Date.now();
		if (remainingMs > 216e5 || remainingMs <= 0) return;
		let cancelled = false;
		controlApiClient.rotateRemoteToken().then((res) => {
			if (cancelled) return;
			setRemoteToken(res.token);
			setOwnerSecurity((prev) => prev ? {
				...prev,
				remoteTokenExpiresAtMs: res.device.expiresAtMs,
				remoteTokenVersion: res.device.tokenVersion
			} : prev);
			if (bridge instanceof WebBackendBotBridge) bridge.reconnectRealtime();
		}).catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [
		isMock,
		ownerSecurity?.isRemoteClient,
		ownerSecurity?.remoteTokenExpiresAtMs,
		ownerSecurity?.locked,
		bridge
	]);
	import_react.useEffect(() => {
		return () => {
			if (bridge instanceof WebBackendBotBridge) bridge.dispose();
		};
	}, [bridge]);
	import_react.useEffect(() => {
		if (isMock || !authUser) return;
		const timer = window.setInterval(() => {
			if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
			ensureMediaTicket(activeBotIdRef.current, { allowCookieSession: true });
		}, 24e4);
		return () => window.clearInterval(timer);
	}, [isMock, authUser]);
	import_react.useEffect(() => {
		if (!splashDismissed || autoCheckedReliabilityRef.current) return;
		autoCheckedReliabilityRef.current = true;
		const latestStatus = reliabilityAdapter.getStatus();
		setReliabilityStatus(latestStatus);
		if (shouldShowMandatorySetupGate(latestStatus)) setReliabilityOpen(true);
		setReliabilityChecked(true);
	}, [splashDismissed, reliabilityAdapter]);
	import_react.useEffect(() => {
		if (!splashDismissed || !reliabilityChecked || reliabilityOpen || !welcomeConfigLoaded || autoOpenedWelcomeRef.current) return;
		autoOpenedWelcomeRef.current = true;
		if (shouldShowWelcomePopup(getSafeLocalStorage(), welcomeConfig, installedAppInfo)) setWelcomeOpen(true);
	}, [
		splashDismissed,
		reliabilityChecked,
		reliabilityOpen,
		welcomeConfigLoaded,
		welcomeConfig,
		installedAppInfo
	]);
	import_react.useEffect(() => {
		let active = true;
		(typeof document !== "undefined" && "fonts" in document ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 250))]) : Promise.resolve()).then(() => {
			if (active) setAppReady(true);
		});
		return () => {
			active = false;
		};
	}, []);
	const refreshPluginRegistry = import_react.useCallback(async () => {
		if (isMock || !(bridge instanceof WebBackendBotBridge)) return;
		const targetBotId = activeBotIdRef.current;
		pluginRegistryAbortRef.current?.abort(createLifecycleAbortReason("Superseded by newer Plugin Registry refresh"));
		const controller = new AbortController();
		pluginRegistryAbortRef.current = controller;
		setPluginRegistryState((prev) => ({
			...prev,
			status: "LOADING",
			errorMessage: null,
			lastAttemptAtMs: Date.now()
		}));
		try {
			const nextPluginRegistry = await controlApiClient.getPluginRegistry({ signal: controller.signal });
			if (controller.signal.aborted || activeBotIdRef.current !== targetBotId) return;
			const now = Date.now();
			setPluginRegistry(nextPluginRegistry);
			setPluginRegistryState({
				status: "READY",
				errorMessage: null,
				lastAttemptAtMs: now,
				lastLoadedAtMs: now,
				retryCount: 0
			});
		} catch (err) {
			if (controller.signal.aborted || isLifecycleAbortError(err) || err instanceof StaleBotContextError || activeBotIdRef.current !== targetBotId) return;
			const now = Date.now();
			const errMsg = err instanceof Error ? err.message : "Gagal memuat Plugin Registry dari server.";
			setPluginRegistryState((prev) => ({
				status: "ERROR",
				errorMessage: errMsg,
				lastAttemptAtMs: now,
				lastLoadedAtMs: prev.lastLoadedAtMs,
				retryCount: prev.retryCount + 1
			}));
		} finally {
			if (pluginRegistryAbortRef.current === controller) pluginRegistryAbortRef.current = null;
		}
	}, [bridge, isMock]);
	import_react.useEffect(() => {
		return () => {
			pluginRegistryAbortRef.current?.abort(createLifecycleAbortReason("App unmounted"));
			pluginRegistryAbortRef.current = null;
		};
	}, []);
	const refreshCoreBridgeState = import_react.useCallback(async () => {
		const targetBotId = activeBotIdRef.current;
		try {
			const [nextConfig, nextInfo, nextLogs, nextPlugins] = await Promise.all([
				bridge.getBotConfig().catch(() => null),
				bridge.getBotInfo().catch(() => null),
				bridge.getLogs ? bridge.getLogs().catch(() => null) : Promise.resolve(null),
				bridge.getPlugins ? bridge.getPlugins().catch(() => null) : Promise.resolve(null)
			]);
			if (activeBotIdRef.current !== targetBotId) return;
			if (nextConfig) setConfig(nextConfig);
			if (nextInfo) {
				setInfo(nextInfo);
				setInfoHydrated(true);
				setQrData(nextInfo.lastQrData ?? null);
			}
			if (nextPlugins) setPlugins(nextPlugins);
			if (Array.isArray(nextLogs)) setLogs(nextLogs.slice(0, logRetentionLimitRef.current).map((entry) => ({
				...entry,
				message: sanitizeBotLogMessage(entry.message)
			})));
		} catch (err) {
			if (err instanceof StaleBotContextError) return;
		}
	}, [bridge]);
	const refreshAuxiliaryState = import_react.useCallback(async () => {
		const targetBotId = activeBotIdRef.current;
		try {
			const [contactsRes, mediaRes, monitorRes, analyticsRes] = await Promise.allSettled([
				bridge.getContactsPage ? bridge.getContactsPage({
					limit: 100,
					offset: 0
				}).then((r) => r.items) : bridge.getContacts(),
				bridge.getCapturedMediaPage ? bridge.getCapturedMediaPage({
					limit: 30,
					offset: 0
				}).then((r) => r.items) : bridge.getCapturedMedia(),
				!isMock && bridge instanceof WebBackendBotBridge ? controlApiClient.getSystemMonitor() : Promise.resolve(null),
				!isMock && bridge instanceof WebBackendBotBridge ? controlApiClient.getAnalytics() : Promise.resolve(null)
			]);
			refreshPluginRegistry();
			if (activeBotIdRef.current !== targetBotId) return;
			if (contactsRes.status === "fulfilled" && Array.isArray(contactsRes.value)) setContacts(contactsRes.value);
			if (mediaRes.status === "fulfilled" && Array.isArray(mediaRes.value)) setCapturedMedia(mediaRes.value);
			if (monitorRes.status === "fulfilled" && monitorRes.value) setSystemMonitor(monitorRes.value);
			if (analyticsRes.status === "fulfilled" && analyticsRes.value) setAnalyticsSnapshot(analyticsRes.value);
		} catch {}
	}, [
		bridge,
		isMock,
		refreshPluginRegistry
	]);
	const refreshBridgeState = import_react.useCallback(async () => {
		await refreshCoreBridgeState();
		refreshAuxiliaryState();
	}, [refreshAuxiliaryState, refreshCoreBridgeState]);
	const refreshMultiBots = import_react.useCallback(async () => {
		if (isMock || !(bridge instanceof WebBackendBotBridge)) return;
		if (authStatus?.authEnforced && !authUser) return;
		try {
			const snap = await controlApiClient.getMultiBotsSnapshot();
			setBotsSnapshot(snap);
			if (snap.bots.length === 0) {
				if (!emptyBotsRedirectAppliedRef.current && activeSectionRef.current === "dashboard") {
					emptyBotsRedirectAppliedRef.current = true;
					navigateToSection("bots");
				}
				return;
			}
			emptyBotsRedirectAppliedRef.current = false;
			if (snap.activeBotId) {
				activeBotIdRef.current = snap.activeBotId;
				setActiveBotId(snap.activeBotId);
				controlApiClient.setActiveBotContext(snap.activeBotId);
				bridge.setActiveBotId(snap.activeBotId);
				ensureMediaTicket(snap.activeBotId, { allowCookieSession: true });
			}
		} catch {}
	}, [
		authStatus?.authEnforced,
		authUser,
		bridge,
		isMock,
		navigateToSection
	]);
	const handleRetryBackendConnection = import_react.useCallback(async () => {
		if (isMock || !(bridge instanceof WebBackendBotBridge)) return;
		setRetryingBackend(true);
		try {
			setLocalRuntimeStatus(getLocalRuntimeStatus());
			if ((await backendReliability.waitForReady({
				forceProbe: true,
				timeoutMs: isLocalEmbeddedAndroidMode() ? 6e3 : 4e3
			})).ok) {
				await refreshAuthStatus();
				bridge.reconnectRealtime();
				await refreshMultiBots();
				await refreshBridgeState();
			}
		} finally {
			setRetryingBackend(false);
		}
	}, [
		bridge,
		isMock,
		refreshAuthStatus,
		refreshBridgeState,
		refreshMultiBots
	]);
	import_react.useEffect(() => {
		if (isMock || !(bridge instanceof WebBackendBotBridge) || typeof window === "undefined") return;
		let lastResumeProbeAt = 0;
		let lastHealthySyncAt = 0;
		const handleResumeRecovery = () => {
			if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
			const now = Date.now();
			if (now - lastResumeProbeAt < 1e3) return;
			lastResumeProbeAt = now;
			if (bridge.isWsConnected() && bridge.isBackendReachable() && now - lastHealthySyncAt < 15e3) return;
			lastHealthySyncAt = now;
			setLocalRuntimeStatus(getLocalRuntimeStatus());
			backendReliability.waitForReady({
				forceProbe: true,
				timeoutMs: 4e3
			}).then((res) => {
				if (res.ok) {
					if (!bridge.isWsConnected()) bridge.reconnectRealtime();
					refreshAuthStatus();
					refreshBridgeState();
				}
			});
		};
		window.addEventListener("focus", handleResumeRecovery);
		window.addEventListener("online", handleResumeRecovery);
		document.addEventListener("visibilitychange", handleResumeRecovery);
		return () => {
			window.removeEventListener("focus", handleResumeRecovery);
			window.removeEventListener("online", handleResumeRecovery);
			document.removeEventListener("visibilitychange", handleResumeRecovery);
		};
	}, [
		bridge,
		isMock,
		refreshAuthStatus,
		refreshBridgeState
	]);
	import_react.useEffect(() => {
		if (isMock || !(bridge instanceof WebBackendBotBridge) || typeof window === "undefined") return;
		if (!(!backendReachable || reliabilitySnap.lifecycleState === "STARTING" || reliabilitySnap.lifecycleState === "RESTARTING")) return;
		let cancelled = false;
		let inFlight = false;
		const timer = window.setInterval(() => {
			if (cancelled || inFlight) return;
			if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
			inFlight = true;
			backendReliability.waitForReady({
				timeoutMs: 2500,
				forceProbe: true
			}).then(async (probe) => {
				if (cancelled || !probe.ok) return;
				setLocalRuntimeStatus(getLocalRuntimeStatus());
				await refreshAuthStatus();
				if (!bridge.isWsConnected()) bridge.reconnectRealtime();
				await refreshBridgeState();
			}).finally(() => {
				inFlight = false;
			});
		}, 2500);
		return () => {
			cancelled = true;
			window.clearInterval(timer);
		};
	}, [
		backendReachable,
		bridge,
		isMock,
		refreshAuthStatus,
		refreshBridgeState,
		reliabilitySnap.lifecycleState
	]);
	const handleSelectActiveBot = import_react.useCallback(async (botId) => {
		if (isMock || !(bridge instanceof WebBackendBotBridge)) return;
		const snap = await controlApiClient.setActiveBot(botId);
		const nextBotId = snap.activeBotId || botId;
		const changed = nextBotId !== activeBotIdRef.current;
		activeBotIdRef.current = nextBotId;
		setBotsSnapshot(snap);
		setActiveBotId(nextBotId);
		if (changed) {
			setLogs([]);
			setQrData(null);
			pluginRegistryAbortRef.current?.abort(createLifecycleAbortReason("Switched active bot context"));
			setPluginRegistry(null);
			setPluginRegistryState(createInitialPluginRegistryLoadState());
		}
		controlApiClient.setActiveBotContext(nextBotId);
		bridge.setActiveBotId(nextBotId);
		await refreshBridgeState();
	}, [
		bridge,
		isMock,
		refreshBridgeState
	]);
	import_react.useEffect(() => {
		let mounted = true;
		const unsubQr = bridge.receiveQr((nextQr) => {
			if (mounted) setQrData(nextQr);
		});
		const unsubStatus = bridge.receiveConnectionStatus((_status, nextInfo) => {
			if (mounted) {
				setInfo(nextInfo);
				setInfoHydrated(true);
			}
		});
		const unsubLog = bridge.receiveBotLog((entry) => {
			if (!mounted) return;
			const cleanEntry = {
				...entry,
				message: sanitizeBotLogMessage(entry.message)
			};
			setLogs((prev) => {
				if (prev.some((p) => p.id === cleanEntry.id)) return prev;
				return [cleanEntry, ...prev].slice(0, logRetentionLimitRef.current);
			});
		});
		let unsubBots;
		let unsubReach;
		let unsubWsConn;
		if (bridge instanceof WebBackendBotBridge) {
			unsubBots = bridge.onBotsSnapshot((snap) => {
				if (!mounted) return;
				setBotsSnapshot(snap);
				if (snap.activeBotId) {
					const changed = snap.activeBotId !== activeBotIdRef.current;
					activeBotIdRef.current = snap.activeBotId;
					setActiveBotId(snap.activeBotId);
					controlApiClient.setActiveBotContext(snap.activeBotId);
					if (changed) {
						setLogs([]);
						setQrData(null);
						bridge.setActiveBotId(snap.activeBotId);
						refreshBridgeState();
					}
				}
			});
			unsubReach = bridge.onBackendReachability((reachable) => {
				if (mounted) setBackendReachable(reachable);
			});
			unsubWsConn = bridge.onWsConnectionChange((connected) => {
				if (mounted) setWsConnected(connected);
			});
		} else setWsConnected(false);
		const gateBlocked = Boolean(lanTokenError) || Boolean(remoteTokenError) || Boolean(!isMock && getPendingRemotePairingCode() && !getRemoteToken()) || Boolean(isRemoteBrowserClient() && !getRemoteToken() && !ownerSecurity?.isRemoteClient) || Boolean(authStatus?.authEnforced && !authUser) || Boolean(ownerSecurity && (ownerSecurity.lockFileUnreadable || ownerSecurity.storageMode === "KEYSTORE_FAILED" || ownerSecurity.keystoreAvailable === false || ownerSecurity.configured && ownerSecurity.locked));
		if (!isMock && (authChecking || gateBlocked)) return () => {
			mounted = false;
			unsubQr();
			unsubStatus();
			unsubLog();
			unsubBots?.();
			unsubReach?.();
			unsubWsConn?.();
		};
		refreshMultiBots().then(() => refreshBridgeState());
		return () => {
			mounted = false;
			unsubQr();
			unsubStatus();
			unsubLog();
			unsubBots?.();
			unsubReach?.();
			unsubWsConn?.();
		};
	}, [
		authChecking,
		authStatus?.authEnforced,
		authUser,
		bridge,
		isMock,
		lanTokenError,
		ownerSecurity,
		refreshBridgeState,
		refreshMultiBots,
		remoteTokenError
	]);
	import_react.useEffect(() => {
		if (!corePrefs.dashboardAutoRefresh || isMock || typeof window === "undefined") return;
		if (authChecking || authStatus?.authEnforced && !authUser || ownerSecurity?.locked) return;
		const timer = window.setInterval(() => {
			if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
			if (!backendReachable) return;
			refreshBridgeState();
		}, 2e4);
		return () => window.clearInterval(timer);
	}, [
		authChecking,
		authStatus?.authEnforced,
		authUser,
		backendReachable,
		corePrefs.dashboardAutoRefresh,
		isMock,
		ownerSecurity?.locked,
		refreshBridgeState
	]);
	import_react.useEffect(() => {
		const prev = prevConnectionStateRef.current;
		prevConnectionStateRef.current = info.connectionState;
		if (prev !== "CONNECTED" && info.connectionState === "CONNECTED" && info.sessionExists && activeSection === "pairing") {
			setPairingRedirectNotice(null);
			const formatted = info.connectedPhone ? formatPhoneWithSensor(info.connectedPhone, config.sensorNomor) : "";
			setPairingSuccessNotice(config.language === "id" ? `WhatsApp berhasil terhubung${formatted ? ` (${formatted})` : ""}! Sesi disimpan aman dan bot siap digunakan.` : `WhatsApp connected${formatted ? ` (${formatted})` : ""}! Session saved securely and bot is ready.`);
			navigateToSection("dashboard");
		}
	}, [
		info.connectionState,
		info.sessionExists,
		info.connectedPhone,
		activeSection,
		config.sensorNomor,
		config.language,
		navigateToSection
	]);
	const handleStart = async () => {
		setActionFeedback(null);
		setBusy(true);
		try {
			let latestInfo = info;
			let probeSucceeded = false;
			try {
				latestInfo = await bridge.getBotInfo();
				setInfo(latestInfo);
				setInfoHydrated(true);
				probeSucceeded = true;
			} catch {
				probeSucceeded = false;
			}
			const freshLocalStatus = getLocalRuntimeStatus();
			if (freshLocalStatus) setLocalRuntimeStatus(freshLocalStatus);
			const hostUpper = String(freshLocalStatus?.state ?? localRuntimeStatus?.state ?? "").toUpperCase();
			const runtimeWarmingUp = hostUpper === "EXTRACTING" || hostUpper === "STARTING" || hostUpper === "RESTARTING";
			const currentlyReachable = isMock || backendReliability.getSnapshot().reachable;
			if (!probeSucceeded || runtimeWarmingUp || !currentlyReachable) {
				await handleRetryBackendConnection();
				if (!isMock && !backendReliability.getSnapshot().reachable) {
					setActionFeedback({
						tone: "error",
						message: config.language === "id" ? "Backend Node.js lokal belum siap merespons. Mohon tunggu sebentar lalu coba tekan Start Bot lagi." : "Local Node.js backend is not ready yet. Please wait a moment and tap Start Bot again."
					});
					return;
				}
				try {
					latestInfo = await bridge.getBotInfo();
					setInfo(latestInfo);
					setInfoHydrated(true);
				} catch (err) {
					setActionFeedback({
						tone: "error",
						message: err instanceof Error ? err.message : config.language === "id" ? "Gagal membaca status sesi bot." : "Failed to read bot session status."
					});
					return;
				}
			}
			if (!hasPersistedBotSession(latestInfo) || latestInfo.connectionState === "LOGGED_OUT" || latestInfo.unifiedConnectionState === "SESSION_INVALID" || latestInfo.authSessionStatus === "AUTH_SESSION_INVALID") {
				setPairingSuccessNotice(null);
				setPairingRedirectNotice(config.language === "id" ? "Belum ada nomor WhatsApp yang tertaut. Pilih Scan QR Code atau Pairing Code di bawah untuk menghubungkan WhatsApp terlebih dahulu." : "No WhatsApp account is linked yet. Choose QR Code or Pairing Code below to link your account first.");
				navigateToSection("pairing");
				return;
			}
			await bridge.startBot();
			setInfoHydrated(true);
			await Promise.all([refreshCoreBridgeState(), refreshMultiBots()]);
			refreshAuxiliaryState();
			const postStartInfo = await bridge.getBotInfo().catch(() => null);
			if (postStartInfo) {
				setInfo(postStartInfo);
				if (postStartInfo.connectionState === "NETWORK_OFFLINE") setActionFeedback({
					tone: "info",
					message: config.language === "id" ? "Jaringan internet sedang terputus. Sesi WhatsApp tersimpan aman dan bot akan menyambung otomatis begitu internet aktif." : "Device network is offline. Your WhatsApp session is preserved and the bot will reconnect automatically when internet returns."
				});
				else if (postStartInfo.connectionState === "PAIRING_CODE_REQUIRED") setActionFeedback({
					tone: "info",
					message: config.language === "id" ? "Menunggu konfirmasi Pairing Code pada perangkat WhatsApp Anda." : "Waiting for Pairing Code confirmation on your WhatsApp device."
				});
			}
		} catch (err) {
			const msg = err instanceof Error ? err.message : config.language === "id" ? "Gagal menjalankan bot WhatsApp." : "Failed to start WhatsApp bot.";
			setActionFeedback({
				tone: "error",
				message: msg
			});
		} finally {
			setBusy(false);
		}
	};
	const handleRequestQr = async (isRefresh = false) => {
		setActionFeedback(null);
		setBusy(true);
		try {
			if (bridge.requestQrPairing) await bridge.requestQrPairing(isRefresh);
			else await bridge.startBot();
			await Promise.all([refreshCoreBridgeState(), refreshMultiBots()]);
			refreshAuxiliaryState();
		} catch (err) {
			const msg = err instanceof Error ? err.message : config.language === "id" ? "Gagal meminta QR Code." : "Failed to request QR Code.";
			setActionFeedback({
				tone: "error",
				message: msg
			});
			throw err;
		} finally {
			setBusy(false);
		}
	};
	const handleStop = async () => {
		setActionFeedback(null);
		setBusy(true);
		try {
			await bridge.stopBot();
			setInfoHydrated(true);
			await Promise.all([refreshCoreBridgeState(), refreshMultiBots()]);
		} catch (err) {
			setActionFeedback({
				tone: "error",
				message: err instanceof Error ? err.message : config.language === "id" ? "Gagal menghentikan bot." : "Failed to stop bot."
			});
		} finally {
			setBusy(false);
		}
	};
	const requestStopWithConfirmation = () => {
		if (!corePrefs.confirmRiskyActions) {
			handleStop();
			return;
		}
		setPendingRiskyAction({
			title: lang === "id" ? "Hentikan Bot WhatsApp?" : "Stop WhatsApp Bot?",
			description: lang === "id" ? "Bot akan berhenti memproses pesan dan story sampai dijalankan kembali. Sesi login WhatsApp Anda tetap tersimpan aman." : "Bot will pause message and story processing until started again. Your WhatsApp session remains safely saved.",
			confirmLabel: lang === "id" ? "Ya, Hentikan Bot" : "Yes, Stop Bot",
			onConfirm: async () => {
				setPendingRiskyAction(null);
				await handleStop();
			}
		});
	};
	const handleReconnect = async () => {
		setActionFeedback(null);
		setBusy(true);
		try {
			await bridge.reconnectBot();
			setInfoHydrated(true);
			await Promise.all([refreshCoreBridgeState(), refreshMultiBots()]);
			refreshAuxiliaryState();
		} catch (err) {
			setActionFeedback({
				tone: "error",
				message: err instanceof Error ? err.message : config.language === "id" ? "Gagal melakukan reconnect bot." : "Failed to reconnect bot."
			});
		} finally {
			setBusy(false);
		}
	};
	const handleRequestPairingCode = async (phoneNumber) => {
		setActionFeedback(null);
		setBusy(true);
		try {
			await bridge.requestPairingCode(phoneNumber);
			await Promise.all([refreshCoreBridgeState(), refreshMultiBots()]);
			refreshAuxiliaryState();
		} catch (err) {
			const msg = err instanceof Error ? err.message : config.language === "id" ? "Gagal meminta Pairing Code." : "Failed to request Pairing Code.";
			setActionFeedback({
				tone: "error",
				message: msg
			});
			throw err;
		} finally {
			setBusy(false);
		}
	};
	const handleDeleteSession = async () => {
		setActionFeedback(null);
		setBusy(true);
		try {
			await bridge.deleteSession();
			setInfoHydrated(true);
			await Promise.all([refreshCoreBridgeState(), refreshMultiBots()]);
		} catch (err) {
			setActionFeedback({
				tone: "error",
				message: err instanceof Error ? err.message : config.language === "id" ? "Gagal menghapus sesi WhatsApp." : "Failed to delete WhatsApp session."
			});
		} finally {
			setBusy(false);
		}
	};
	const handleUpdateConfig = async (patch) => {
		const updated = await bridge.updateBotConfig(patch);
		setConfig(updated);
	};
	const handleSyncContacts = async () => {
		setBusy(true);
		try {
			const next = await bridge.syncContacts();
			setContacts(next);
		} finally {
			setBusy(false);
		}
	};
	const handlePostStory = async (payload) => {
		setBusy(true);
		try {
			const res = await bridge.postStory(payload);
			await refreshBridgeState();
			return res;
		} finally {
			setBusy(false);
		}
	};
	const handleExecuteCommand = async (commandText) => {
		const res = await bridge.executeBotCommand(commandText);
		await refreshBridgeState();
		return res;
	};
	const handleUpsertAutoResponder = async (rule) => {
		if (!bridge.upsertAutoResponder) return;
		const next = await bridge.upsertAutoResponder(rule);
		setPlugins(next);
	};
	const handleDeleteAutoResponder = async (id) => {
		if (!bridge.deleteAutoResponder) return;
		const next = await bridge.deleteAutoResponder(id);
		setPlugins(next);
	};
	const handleUpsertScheduledTask = async (task) => {
		if (!bridge.upsertScheduledTask) return;
		const next = await bridge.upsertScheduledTask(task);
		setPlugins(next);
	};
	const handleDeleteScheduledTask = async (id) => {
		if (!bridge.deleteScheduledTask) return;
		const next = await bridge.deleteScheduledTask(id);
		setPlugins(next);
	};
	const lang = config.language;
	const copy = UI_COPY[lang];
	const getNavLabel = (id) => {
		switch (id) {
			case "dashboard": return copy.nav.dashboard;
			case "bots": return copy.nav.bots;
			case "pairing": return copy.nav.pairing;
			case "features": return copy.nav.features;
			case "lists": return copy.nav.lists;
			case "post-story": return copy.nav.postStory;
			case "contacts": return copy.nav.contacts;
			case "plugins-ecosystem": return copy.nav.pluginsEcosystem;
			case "business-store": return copy.nav.businessStore;
			case "payment-settings": return copy.nav.paymentSettings;
			case "automation-studio": return copy.nav.automationStudio;
			case "routing-control": return copy.nav.routingControl;
			case "private-forwarder": return copy.nav.privateForwarder;
			case "scheduler-broadcast": return copy.nav.messageScheduler;
			case "personal-reminders": return copy.nav.personalReminders;
			case "personal-vault": return copy.nav.personalVault;
			case "qr-pdf-tools": return copy.nav.qrPdfTools;
			case "student-workspace": return copy.nav.studentWorkspace;
			case "system-control": return copy.nav.systemControl;
			case "logs": return copy.nav.logs;
			case "architecture": return copy.nav.architecture;
			case "github": return copy.nav.github;
			case "about": return copy.nav.aboutMe;
		}
	};
	const isRunning = info.connectionState === "CONNECTED" || info.connectionState === "CONNECTING" || info.connectionState === "QR_REQUIRED" || info.connectionState === "PAIRING_CODE_REQUIRED" || info.connectionState === "RECONNECTING" || info.connectionState === "NETWORK_OFFLINE" || info.unifiedConnectionState === "SESSION_RESTORING";
	const getNavPulse = (id) => {
		if (id === "pairing") {
			if (info.connectionState === "CONNECTED") return {
				active: true,
				tone: info.isMock ? "warning" : "success",
				label: info.isMock ? "Mock connected" : "Connected"
			};
			if (info.connectionState === "QR_REQUIRED" || info.connectionState === "PAIRING_CODE_REQUIRED") return {
				active: true,
				tone: "warning",
				label: "Pairing required"
			};
		}
		if (id === "features" && config.autoReadStatus) return {
			active: true,
			tone: "success",
			label: "Auto Read Status active"
		};
		if (id === "lists" && (config.blackList.length > 0 || config.whiteList.length > 0)) return {
			active: true,
			tone: "cyan",
			label: "List filter active"
		};
		if (id === "github" && releaseStatus?.hasUpdate) return {
			active: true,
			tone: "warning",
			label: `Update ${releaseStatus.latestVersion ?? "available"}`
		};
		return null;
	};
	const currentNavLabel = getNavLabel(activeSection);
	const handleLogout = async () => {
		try {
			await controlApiClient.logoutAccount();
		} catch {}
		setSessionToken(null);
		clearOwnerSecurityTokens();
		setAuthUser(null);
		setBotsSnapshot(null);
		setQrData(null);
		setLogs([]);
		setAuthStatus((prev) => prev ? {
			...prev,
			user: null
		} : prev);
		setOwnerSecurity((prev) => prev && prev.configured ? {
			...prev,
			locked: true,
			unlocked: false,
			reauthValid: false
		} : prev);
		if (bridge instanceof WebBackendBotBridge) bridge.reconnectRealtime();
		refreshAuthStatus();
	};
	const handleLockLocalOwner = async () => {
		try {
			await controlApiClient.lockLocalOwner();
		} catch {}
		clearOwnerSecurityTokens();
		setOwnerSecurity((prev) => prev ? {
			...prev,
			locked: true,
			unlocked: false,
			reauthValid: false
		} : prev);
	};
	const requiresLocalOwnerGate = !isMock && Boolean(ownerSecurity && (ownerSecurity.lockFileUnreadable || ownerSecurity.storageMode === "KEYSTORE_FAILED" || ownerSecurity.keystoreAvailable === false || ownerSecurity.configured && ownerSecurity.locked));
	const pendingRemotePairingGate = Boolean(!isMock && getPendingRemotePairingCode() && !getRemoteToken());
	const requiresLoginGate = !isMock && (Boolean(lanTokenError) || Boolean(remoteTokenError) || pendingRemotePairingGate || isRemoteBrowserClient() && !getRemoteToken() && !ownerSecurity?.isRemoteClient || Boolean(authStatus?.authEnforced && !authUser) || requiresLocalOwnerGate);
	if (!isMock && requiresLoginGate) return /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [!splashDismissed && /* @__PURE__ */ import_jsx_runtime.jsx(SplashGate, {
		ready: appReady,
		onComplete: () => setSplashDismissed(true)
	}), /* @__PURE__ */ import_jsx_runtime.jsx(AuthGate, {
		authStatus,
		ownerSecurity,
		lanTokenError,
		remoteTokenError,
		checking: authChecking,
		backendOnline: backendReachable,
		reliabilitySnap,
		localRuntimeStatus,
		onRestartLocalRuntime: isLocalEmbeddedAndroidMode() ? handleRestartLocalRuntime : void 0,
		onRefreshStatus: refreshAuthStatus,
		onOwnerUnlocked: () => {
			setOwnerSecurity((prev) => prev ? {
				...prev,
				locked: false,
				unlocked: true
			} : prev);
			refreshAuthStatus().then(async () => {
				await ensureMediaTicket(activeBotIdRef.current, { allowCookieSession: true });
				if (bridge instanceof WebBackendBotBridge) bridge.reconnectRealtime();
				refreshMultiBots().then(() => refreshBridgeState());
			});
		},
		onAuthenticated: (user, token, ownerTok) => {
			setSessionToken(token);
			if (ownerTok) setOwnerToken(ownerTok);
			setAuthUser(user);
			setAuthStatus((prev) => prev ? {
				...prev,
				hasUsers: true,
				authEnforced: true,
				user
			} : prev);
			setOwnerSecurity((prev) => prev && (ownerTok || prev.unlocked) ? {
				...prev,
				locked: false,
				unlocked: true
			} : prev);
			refreshAuthStatus().then(() => ensureMediaTicket(activeBotIdRef.current, { allowCookieSession: true }).then(() => {
				if (bridge instanceof WebBackendBotBridge) bridge.reconnectRealtime();
				refreshMultiBots().then(() => refreshBridgeState());
			}));
		}
	})] });
	const locationGateEvaluation = evaluateMandatoryLocationGate({
		permissions: appPermissions,
		verifying: locationVerifying,
		verifiedOnce: locationVerifiedOnce,
		lastResult: lastLocationResult,
		acknowledgedHardwareFailure: acknowledgedLocationHwError
	});
	if (!isMock && appPermissions.isNativeAndroid && locationGateEvaluation.shouldBlockDashboard) return /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [!splashDismissed && /* @__PURE__ */ import_jsx_runtime.jsx(SplashGate, {
		ready: appReady,
		onComplete: () => setSplashDismissed(true)
	}), /* @__PURE__ */ import_jsx_runtime.jsx(MandatoryLocationPermissionPage, {
		language: lang,
		permissions: appPermissions,
		evaluation: locationGateEvaluation,
		verifying: locationVerifying,
		onRequestLocationPermission: () => {
			requestNativeLocationPermission();
		},
		onOpenAppSettings: () => {
			reliabilityAdapter.openAppPermissionsSettings();
		},
		onOpenLocationSettings: () => {
			openDeviceLocationSettings();
		},
		onReverify: () => {
			const latestPerms = readAppPermissionsStatus();
			setAppPermissions(latestPerms);
			if (latestPerms.location.granted) {
				setLocationVerifiedOnce(false);
				runMandatoryLocationVerification();
			}
		},
		onContinueWithRecordedHardwareStatus: appPermissions.location.granted ? () => setAcknowledgedLocationHwError(true) : void 0
	})] });
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "min-h-screen bg-transparent text-[var(--md-on-surface)] flex",
		children: [
			!splashDismissed && /* @__PURE__ */ import_jsx_runtime.jsx(SplashGate, {
				ready: appReady,
				onComplete: () => setSplashDismissed(true)
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(AdminUsersModal, {
				open: adminUsersOpen,
				onClose: () => setAdminUsersOpen(false)
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(MobileQuickActionsSheet, {
				open: quickActionsOpen,
				onClose: () => setQuickActionsOpen(false),
				language: lang,
				experienceMode: corePrefs.experienceMode,
				themeMode: corePrefs.themeMode,
				materialYouSeed: corePrefs.materialYouSeed,
				backgroundGuardReady: reliabilityStatus.allRequiredReady,
				backgroundGuardLabel: copy.controls.backgroundGuard,
				hasUpdate: Boolean(releaseStatus?.hasUpdate),
				latestVersion: releaseStatus?.latestVersion ?? null,
				checkingUpdate,
				isAdmin: authUser?.role === "ADMIN",
				sessionLabel: ownerSecurity?.isRemoteClient ? ownerSecurity.remoteTransport === "REMOTE_DIRECT" ? "REMOTE DIRECT" : "REMOTE TUNNEL" : ownerSecurity?.isLanClient ? "LAN #DASBOR" : "LOKAL",
				sessionKind: ownerSecurity?.isRemoteClient ? "remote" : ownerSecurity?.isLanClient ? "lan" : "local",
				canLockOwner: Boolean(ownerSecurity?.configured && !ownerSecurity?.isLanClient && !ownerSecurity?.isRemoteClient && !authUser),
				authUsername: authUser?.username ?? null,
				onChangeSeed: (seed) => handleUpdateCorePrefs({ materialYouSeed: seed }),
				onChangeMode: (mode) => handleUpdateCorePrefs({ experienceMode: mode }),
				onChangeThemeMode: (mode) => handleUpdateCorePrefs({ themeMode: mode }),
				onChangeLanguage: (nextLang) => void handleUpdateConfig({ language: nextLang }),
				onOpenInspector: () => handleOpenTechnicalDrawer(),
				onOpenSettings: () => handleOpenSystemControlTab("settings"),
				onOpenBackgroundGuard: () => {
					setReliabilityStatus(reliabilityAdapter.getStatus());
					setReliabilityOpen(true);
				},
				onCheckUpdate: () => {
					if (releaseStatus?.hasUpdate) setUpdateModalOpen(true);
					else {
						handleCheckForUpdates(true);
						navigateToSection("github");
					}
				},
				onOpenGuide: () => setOnboardingOpen(true),
				onOpenAdminUsers: () => setAdminUsersOpen(true),
				onLockOwner: () => void handleLockLocalOwner(),
				onLogout: () => void handleLogout()
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(ConfirmActionModal, {
				open: Boolean(pendingRiskyAction),
				title: pendingRiskyAction?.title ?? "",
				description: pendingRiskyAction?.description ?? "",
				confirmLabel: pendingRiskyAction?.confirmLabel ?? (lang === "id" ? "Lanjutkan" : "Proceed"),
				cancelLabel: lang === "id" ? "Batal" : "Cancel",
				busy,
				onCancel: () => setPendingRiskyAction(null),
				onConfirm: () => pendingRiskyAction ? pendingRiskyAction.onConfirm() : void 0
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(TechnicalDrawer, {
				open: technicalDrawerOpen,
				initialTab: technicalDrawerTab,
				language: lang,
				experienceMode: corePrefs.experienceMode,
				onChangeExperienceMode: (mode) => handleUpdateCorePrefs({ experienceMode: mode }),
				onClose: () => setTechnicalDrawerOpen(false),
				botInfo: info,
				systemMonitor,
				pluginSnapshot: pluginRegistry,
				localRuntimeStatus,
				reliabilitySnap,
				isMockMode: info.isMock,
				onRefreshMonitor: refreshBridgeState
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(OwnerReauthModal, {
				open: reauthModalOpen,
				reason: reauthReason,
				onClose: () => setReauthModalOpen(false),
				onVerified: (expiresAtMs) => {
					setReauthModalOpen(false);
					setReauthReason(null);
					setOwnerSecurity((prev) => prev ? {
						...prev,
						reauthValid: true,
						reauthExpiresAtMs: expiresAtMs
					} : prev);
				}
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(OnboardingGuideModal, {
				open: onboardingOpen,
				language: lang,
				onClose: () => setOnboardingOpen(false),
				onJumpToSection: (sec) => navigateToSection(sec)
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(BackgroundSetupModal, {
				open: reliabilityOpen,
				language: lang,
				status: reliabilityStatus,
				adapter: reliabilityAdapter,
				onClosePreviewOrCompleted: () => {
					setReliabilityStatus(reliabilityAdapter.getStatus());
					setReliabilityOpen(false);
				}
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(WelcomePopupModal, {
				open: welcomeOpen,
				config: welcomeConfig,
				hasAppUpdate: Boolean(releaseStatus?.hasUpdate),
				latestAppVersion: releaseStatus?.latestVersion ?? null,
				releaseUrl: releaseStatus?.releaseUrl ?? null,
				onClose: () => setWelcomeOpen(false),
				onDismissForever: () => {
					dismissWelcomePopupForCurrentAppVersion(getSafeLocalStorage(), installedAppInfo);
					setWelcomeOpen(false);
				}
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx(UpdateAvailableModal, {
				open: updateModalOpen,
				language: lang,
				releaseStatus,
				onClose: () => setUpdateModalOpen(false),
				onRemindLater: () => {
					markReleaseSnoozed(getSafeLocalStorage(), releaseStatus);
					setUpdateModalOpen(false);
				}
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("aside", {
				className: "hidden lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-[var(--md-outline-variant)] lg-nav-glass",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex h-16 items-center justify-between border-b border-[var(--md-outline-variant)] px-5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2.5 min-w-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(AppMark, {
								size: 28,
								pulseActive: isRunning,
								pulseTone: info.connectionState === "CONNECTED" && !info.isMock ? "success" : "warning"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "truncate font-display text-base font-bold tracking-tight text-[var(--md-on-surface)]",
								children: ["CUYARA ", /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[var(--md-primary)]",
									children: "Core"
								})]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "text-[11px] font-medium text-[var(--md-on-surface-muted)]",
							children: corePrefs.experienceMode === "BEGINNER" ? "Guide" : "Tech"
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "px-4 pt-3 pb-1",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "relative",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Search, {
								className: "pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--md-on-surface-muted)]",
								"aria-hidden": "true"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "search",
								value: navSearchQuery,
								onChange: (e) => setNavSearchQuery(e.target.value),
								placeholder: lang === "id" ? "Cari menu…" : "Search menu…",
								"aria-label": lang === "id" ? "Cari menu navigasi" : "Search navigation menu",
								className: "w-full min-h-[38px] rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]/85 pl-9 pr-3 text-xs text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-muted)] focus:border-[var(--md-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]/20"
							})]
						})
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("nav", {
						"aria-label": "Primary Navigation",
						className: "flex-1 overflow-y-auto space-y-4 p-4",
						children: [
							"CORE",
							"PERSONAL",
							"STUDIO",
							"SYSTEM"
						].map((groupKey) => {
							const q = navSearchQuery.trim().toLowerCase();
							const groupItems = NAV_ITEM_DEFINITIONS.filter((i) => {
								if (i.group !== groupKey) return false;
								if (!q) return true;
								return getNavLabel(i.id).toLowerCase().includes(q) || i.id.toLowerCase().includes(q) || groupKey.toLowerCase().includes(q);
							});
							if (groupItems.length === 0) return null;
							return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "px-3 pb-1 text-[11px] font-semibold tracking-wide text-[var(--md-on-surface-muted)]",
									children: groupKey === "CORE" ? "CUYARA Core" : groupKey === "PERSONAL" ? "Personal Tools" : groupKey === "STUDIO" ? "Studio & Ecosystem" : "System & Docs"
								}), groupItems.map((item) => {
									const Icon = item.icon;
									const active = activeSection === item.id;
									const navPulse = getNavPulse(item.id);
									return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										"aria-current": active ? "page" : void 0,
										onClick: () => navigateToSection(item.id),
										className: `flex w-full min-h-[40px] items-center gap-3 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] ${active ? "m3-active-pill font-semibold" : "text-[var(--md-on-surface-variant)] hover:bg-black/[0.045] dark:hover:bg-white/[0.06] hover:text-[var(--md-on-surface)] border border-transparent"}`,
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx(Icon, {
												className: `h-4 w-4 shrink-0 ${active ? "text-[var(--md-primary)]" : "text-[var(--md-on-surface-muted)]"}`,
												"aria-hidden": "true"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "truncate",
												children: getNavLabel(item.id)
											}),
											navPulse && /* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, {
												active: navPulse.active,
												tone: navPulse.tone,
												label: navPulse.label,
												className: "ml-auto"
											})
										]
									}, item.id);
								})]
							}, groupKey);
						})
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "border-t border-[var(--md-outline-variant)] p-4 space-y-2.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-2 gap-1.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => handleOpenSystemControlTab("migration"),
								className: "inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--md-primary)] hover:border-[var(--md-outline)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, {
									className: "h-3 w-3 shrink-0",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "truncate",
									children: lang === "id" ? "Migrasi" : "Migrate"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => handleOpenSystemControlTab("settings"),
								className: "inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--md-primary)] hover:border-[var(--md-outline)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Settings, {
									className: "h-3 w-3 shrink-0",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "truncate",
									children: lang === "id" ? "Setelan" : "Settings"
								})]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "text-[11px] text-[var(--md-on-surface-muted)] px-1 space-y-0.5 tabular-nums",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "font-medium text-[var(--md-on-surface-variant)] truncate",
									children: [installedAppInfo.packageName, " · arm64-v8a"]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "truncate",
									children: [
										"v",
										installedAppInfo.versionName,
										" (Build ",
										installedAppInfo.versionCode,
										")"
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "truncate opacity-80",
									children: "itsmecuya/CUYARA-Core"
								})
							]
						})]
					})
				]
			}),
			mobileNavOpen && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "fixed inset-0 z-50 flex lg:hidden",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "fixed inset-0 bg-black/65 backdrop-blur-[6px]",
					onClick: closeMobileNav,
					"aria-hidden": "true"
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("aside", {
					id: "mobile-nav-drawer",
					ref: mobileDrawerRef,
					role: "dialog",
					"aria-modal": "true",
					"aria-label": lang === "id" ? "Menu navigasi" : "Navigation menu",
					tabIndex: -1,
					className: "relative z-10 flex h-dvh max-h-dvh w-72 max-w-[85vw] flex-col rounded-r-[28px] border-r border-[var(--md-outline-variant)] lg-modal-glass focus:outline-none",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex h-16 items-center justify-between border-b border-[var(--md-outline-variant)] px-5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(AppMark, {
									size: 28,
									pulseActive: isRunning,
									pulseTone: info.connectionState === "CONNECTED" && !info.isMock ? "success" : "warning"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "font-display text-base font-extrabold text-[var(--md-on-surface)]",
									children: ["CUYARA ", /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-[var(--md-primary)]",
										children: "Core"
									})]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => setMobileNavOpen(false),
								"aria-label": "Close navigation menu",
								className: "inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--md-on-surface-variant)] hover:bg-black/[0.045] dark:hover:bg-white/[0.06] hover:text-[var(--md-on-surface)]",
								children: /* @__PURE__ */ import_jsx_runtime.jsx(X, {
									className: "h-5 w-5",
									"aria-hidden": "true"
								})
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "px-4 pt-3 pb-1",
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "relative",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Search, {
									className: "pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--md-on-surface-muted)]",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "search",
									value: navSearchQuery,
									onChange: (e) => setNavSearchQuery(e.target.value),
									placeholder: lang === "id" ? "Cari menu…" : "Search menu…",
									"aria-label": lang === "id" ? "Cari menu navigasi" : "Search navigation menu",
									className: "w-full min-h-[40px] rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]/85 pl-9 pr-3 text-xs text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-muted)] focus:border-[var(--md-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]/20"
								})]
							})
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("nav", {
							"aria-label": "Mobile Navigation",
							className: "flex-1 space-y-4 p-4 overflow-y-auto",
							children: [
								"CORE",
								"PERSONAL",
								"STUDIO",
								"SYSTEM"
							].map((groupKey) => {
								const q = navSearchQuery.trim().toLowerCase();
								const groupItems = NAV_ITEM_DEFINITIONS.filter((i) => {
									if (i.group !== groupKey) return false;
									if (!q) return true;
									return getNavLabel(i.id).toLowerCase().includes(q) || i.id.toLowerCase().includes(q) || groupKey.toLowerCase().includes(q);
								});
								if (groupItems.length === 0) return null;
								return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-1",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "px-3 pb-1 text-[11px] font-semibold tracking-wide text-[var(--md-on-surface-muted)]",
										children: groupKey === "CORE" ? "CUYARA Core" : groupKey === "PERSONAL" ? "Personal Tools" : groupKey === "STUDIO" ? "Studio & Ecosystem" : "System & Docs"
									}), groupItems.map((item) => {
										const Icon = item.icon;
										const active = activeSection === item.id;
										const navPulse = getNavPulse(item.id);
										return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											"aria-current": active ? "page" : void 0,
											onClick: () => navigateToSection(item.id),
											className: `flex w-full min-h-[44px] items-center gap-3 rounded-full px-3.5 py-2 text-sm font-medium ${active ? "m3-active-pill font-semibold" : "text-[var(--md-on-surface-variant)] hover:bg-black/[0.045] dark:hover:bg-white/[0.06] hover:text-[var(--md-on-surface)] border border-transparent"}`,
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx(Icon, {
													className: `h-4 w-4 shrink-0 ${active ? "text-[var(--md-primary)]" : "text-[var(--md-on-surface-muted)]"}`,
													"aria-hidden": "true"
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "truncate",
													children: getNavLabel(item.id)
												}),
												navPulse && /* @__PURE__ */ import_jsx_runtime.jsx(PulseStatusDot, {
													active: navPulse.active,
													tone: navPulse.tone,
													label: navPulse.label,
													className: "ml-auto"
												})
											]
										}, item.id);
									})]
								}, groupKey);
							})
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "border-t border-[var(--md-outline-variant)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] grid grid-cols-2 gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => {
									handleOpenSystemControlTab("migration");
									setMobileNavOpen(false);
								},
								className: "inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-2.5 py-2 text-xs font-medium text-[var(--md-primary)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(KeyRound, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Migrasi" : "Migrate" })]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => {
									handleOpenSystemControlTab("settings");
									setMobileNavOpen(false);
								},
								className: "inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] px-2.5 py-2 text-xs font-medium text-[var(--md-primary)]",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Settings, { className: "h-3.5 w-3.5 shrink-0" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Setelan" : "Settings" })]
							})]
						})
					]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex min-w-0 flex-1 flex-col",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("header", {
						className: "sticky top-0 z-30 flex h-14 sm:h-16 items-center justify-between gap-3 border-b border-[var(--md-outline-variant)] lg-nav-glass px-3.5 sm:px-6 lg:px-8",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setMobileNavOpen(true),
									"aria-label": "Open navigation menu",
									"aria-expanded": mobileNavOpen,
									"aria-controls": "mobile-nav-drawer",
									className: "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--md-surface-container-high)]/80 text-[var(--md-on-surface)] lg:hidden active:scale-[0.96]",
									children: /* @__PURE__ */ import_jsx_runtime.jsx(Menu, {
										className: "h-5 w-5",
										"aria-hidden": "true"
									})
								}), /* @__PURE__ */ import_jsx_runtime.jsx("h1", {
									className: "truncate font-display text-[17px] sm:text-lg font-bold tracking-tight text-[var(--md-on-surface)]",
									children: currentNavLabel
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2 shrink-0 lg:hidden",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => navigateToSection(info.connectionState === "CONNECTED" && !info.isMock ? "dashboard" : "pairing"),
									"aria-label": info.connectionState === "CONNECTED" && !info.isMock ? lang === "id" ? "Bot terhubung" : "Bot connected" : lang === "id" ? "Buka pairing bot" : "Open bot pairing",
									className: `inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap ${info.connectionState === "CONNECTED" && !info.isMock ? "bg-[#10B981]/15 text-[#065F46] dark:text-[#34D399]" : info.connectionState === "ERROR" || info.connectionState === "LOGGED_OUT" ? "bg-[#F43F5E]/15 text-[#9F1239] dark:text-[#FB7185]" : "bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]"}`,
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: `h-2 w-2 rounded-full ${info.connectionState === "CONNECTED" && !info.isMock ? "bg-[#10B981]" : info.connectionState === "ERROR" || info.connectionState === "LOGGED_OUT" ? "bg-[#F43F5E]" : "bg-[#F59E0B]"}`,
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: info.connectionState === "CONNECTED" && !info.isMock ? "ON" : info.connectionState === "CONNECTING" || info.connectionState === "RECONNECTING" ? "..." : "OFF" })]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setQuickActionsOpen(true),
									"aria-label": lang === "id" ? "Buka kontrol cepat & tema" : "Open quick controls & theme",
									className: "relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--md-surface-container-high)]/85 text-[var(--md-on-surface)] hover:text-[var(--md-primary)] active:scale-[0.96]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(SlidersHorizontal, {
										className: "h-[18px] w-[18px]",
										"aria-hidden": "true"
									}), (releaseStatus?.hasUpdate || !reliabilityStatus.allRequiredReady) && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										"aria-hidden": "true",
										className: "absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--md-surface-container-high)] bg-[#F59E0B]"
									})]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "hidden lg:flex items-center gap-2 shrink-0",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "hidden xl:block",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(BotConnectionStateBadge, {
											state: info.connectionState,
											isMock: info.isMock,
											language: lang,
											sessionExists: hasPersistedBotSession(info),
											authSessionStatus: info.authSessionStatus,
											runtimeState: info.runtimeState,
											unifiedConnectionState: info.unifiedConnectionState,
											stoppedByUser: info.stoppedByUser,
											desiredState: info.desiredState
										})
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx(MaterialYouPalettePicker, {
										value: corePrefs.materialYouSeed,
										language: lang,
										onChange: (seed) => handleUpdateCorePrefs({ materialYouSeed: seed })
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => handleUpdateCorePrefs({ themeMode: corePrefs.themeMode === "dark" ? "light" : "dark" }),
										"aria-label": corePrefs.themeMode === "dark" ? lang === "id" ? "Beralih ke mode terang" : "Switch to light mode" : lang === "id" ? "Beralih ke mode gelap" : "Switch to dark mode",
										title: corePrefs.themeMode === "dark" ? lang === "id" ? "Mode Terang (Porcelain Glass)" : "Light Mode (Porcelain Glass)" : lang === "id" ? "Mode Gelap (Slate)" : "Dark Mode (Slate)",
										className: "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/75 text-[var(--md-on-surface-variant)] hover:border-[var(--md-outline)] hover:text-[var(--md-primary)] transition-colors",
										children: corePrefs.themeMode === "dark" ? /* @__PURE__ */ import_jsx_runtime.jsx(Sun, {
											className: "h-4 w-4",
											"aria-hidden": "true"
										}) : /* @__PURE__ */ import_jsx_runtime.jsx(Moon, {
											className: "h-4 w-4",
											"aria-hidden": "true"
										})
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "inline-flex items-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]/85 p-0.5 text-[11px]",
										"aria-label": lang === "id" ? "Mode Pengalaman Control Center" : "Control Center Mode",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => handleUpdateCorePrefs({ experienceMode: "BEGINNER" }),
											className: `rounded-full px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${corePrefs.experienceMode === "BEGINNER" ? "bg-[var(--md-primary)] text-[var(--md-on-primary)] font-semibold" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
											children: lang === "id" ? "Pemula" : "Guided"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => handleUpdateCorePrefs({ experienceMode: "ADVANCED" }),
											className: `rounded-full px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${corePrefs.experienceMode === "ADVANCED" ? "bg-[var(--md-primary)] text-[var(--md-on-primary)] font-semibold" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
											children: lang === "id" ? "Teknis" : "Advanced"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => handleOpenTechnicalDrawer(),
										"aria-label": lang === "id" ? "Buka Technical Inspector Drawer" : "Open Technical Inspector Drawer",
										title: lang === "id" ? "Inspector Teknis Core" : "Core Technical Inspector",
										className: "inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full border border-[var(--md-outline)] bg-[var(--md-secondary-container)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-secondary-container)] hover:brightness-110 whitespace-nowrap",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Activity, {
											className: "h-3.5 w-3.5 text-[var(--md-primary)]",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "Inspector" })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => handleOpenSystemControlTab("settings"),
										"aria-label": lang === "id" ? "Pengaturan Control Center" : "Control Center Settings",
										title: lang === "id" ? "Pengaturan & Blur" : "Settings & Blur",
										className: "inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/75 text-[var(--md-on-surface-variant)] hover:border-[var(--md-outline)] hover:text-[var(--md-primary)]",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Settings, {
											className: "h-4 w-4",
											"aria-hidden": "true"
										})
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "inline-flex items-center gap-0.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)]/85 p-0.5 text-xs",
										"aria-label": copy.controls.languageLabel,
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx(Languages, {
												className: "ml-1.5 h-3.5 w-3.5 text-[var(--md-primary)]",
												"aria-hidden": "true"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => void handleUpdateConfig({ language: "id" }),
												className: `rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${lang === "id" ? "bg-[var(--md-primary)] text-[var(--md-on-primary)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
												children: "ID"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => void handleUpdateConfig({ language: "en" }),
												className: `rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${lang === "en" ? "bg-[var(--md-primary)] text-[var(--md-on-primary)]" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
												children: "EN"
											})
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => {
											setReliabilityStatus(reliabilityAdapter.getStatus());
											setReliabilityOpen(true);
										},
										"aria-label": copy.controls.backgroundGuard,
										title: copy.controls.backgroundGuard,
										className: `inline-flex h-9 w-9 items-center justify-center rounded-full border transition-all ${reliabilityStatus.allRequiredReady ? "border-[#10B981]/35 bg-[#10B981]/12 text-[#065F46] dark:text-[#34D399]" : "border-[#F59E0B]/55 bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]"}`,
										children: /* @__PURE__ */ import_jsx_runtime.jsx(ShieldCheck, {
											className: "h-4 w-4",
											"aria-hidden": "true"
										})
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => {
											if (releaseStatus?.hasUpdate) setUpdateModalOpen(true);
											else {
												handleCheckForUpdates(true);
												navigateToSection("github");
											}
										},
										"aria-label": releaseStatus?.hasUpdate ? `${copy.controls.updateAvailable} ${releaseStatus.latestVersion}` : checkingUpdate ? copy.controls.checkingUpdate : copy.controls.checkUpdate,
										title: releaseStatus?.hasUpdate ? `${copy.controls.updateAvailable}: ${releaseStatus.latestVersion} (rilis publik itsmecuya/CUYARA-Core)` : checkingUpdate ? copy.controls.checkingUpdate : `${copy.controls.checkUpdate} · itsmecuya/CUYARA-Core`,
										className: `cuyara-btn-interactive relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-all ${releaseStatus?.hasUpdate ? "border-[#F59E0B]/75 bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]" : "border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/75 text-[var(--md-on-surface)] hover:border-[var(--md-outline)]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(BellRing, {
											className: `h-4 w-4 ${checkingUpdate ? "animate-pulse text-[var(--md-primary)]" : releaseStatus?.hasUpdate ? "text-[#92400E] dark:text-[#FBBF24]" : "text-[var(--md-primary)]"}`,
											"aria-hidden": "true"
										}), releaseStatus?.hasUpdate && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											"aria-hidden": "true",
											className: "absolute -right-0.5 -top-0.5 flex h-3 w-3 items-center justify-center",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { className: "absolute inline-flex h-full w-full animate-ping rounded-full bg-[#F59E0B] opacity-75" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { className: "relative inline-flex h-2.5 w-2.5 rounded-full border border-[var(--md-surface-container)] bg-[#F43F5E]" })]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => setOnboardingOpen(true),
										"aria-label": "Panduan Cepat Pengguna Baru",
										title: "Panduan Cepat",
										className: "inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/75 text-[var(--md-primary)] hover:border-[var(--md-outline)]",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(BookOpen, {
											className: "h-4 w-4",
											"aria-hidden": "true"
										})
									}),
									authUser?.role === "ADMIN" && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setAdminUsersOpen(true),
										"aria-label": "Kelola Akun Pengguna",
										title: "Kelola Akun Teman",
										className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--md-outline)] bg-[var(--md-secondary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-secondary-container)] hover:brightness-110 whitespace-nowrap",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Users, {
											className: "h-3.5 w-3.5 text-[var(--md-primary)]",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Akun" : "Users" })]
									}),
									ownerSecurity?.isRemoteClient ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										title: `Sesi Remote Internet (${ownerSecurity.remoteTransport || "REMOTE_TUNNEL"})${ownerSecurity.remoteDeviceName ? ` · ${ownerSecurity.remoteDeviceName}` : ""}${ownerSecurity.remoteScope ? ` · ${ownerSecurity.remoteScope}` : ""}`,
										className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--md-outline)] bg-[var(--md-secondary-container)] px-3 py-1.5 text-[11px] font-semibold text-[var(--md-primary)] whitespace-nowrap",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Globe, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ownerSecurity.remoteTransport === "REMOTE_DIRECT" ? "REMOTE DIRECT" : "REMOTE TUNNEL" })]
									}) : ownerSecurity?.isLanClient ? /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										title: `Sesi Local Web Dashboard (#DASBOR)${ownerSecurity.lanTokenLabel ? ` · ${ownerSecurity.lanTokenLabel}` : ""}`,
										className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--md-outline)] bg-[var(--md-secondary-container)] px-3 py-1.5 text-[11px] font-semibold text-[var(--md-primary)] whitespace-nowrap",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Wifi, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "LAN" })]
									}) : null,
									ownerSecurity?.configured && !ownerSecurity?.isLanClient && !ownerSecurity?.isRemoteClient && !authUser && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => void handleLockLocalOwner(),
										"aria-label": "Kunci aplikasi CUYARA Core",
										title: "Kunci Aplikasi (PIN Owner Lokal)",
										className: "inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/75 text-[var(--md-on-surface-variant)] hover:border-[#F59E0B]/60 hover:text-[#92400E] dark:hover:text-[#FBBF24]",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Lock, {
											className: "h-4 w-4",
											"aria-hidden": "true"
										})
									}),
									authUser && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => void handleLogout(),
										"aria-label": `Keluar dari ${authUser.username}`,
										title: `Masuk sebagai @${authUser.username} · Klik untuk Keluar`,
										className: "inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]/75 px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface-variant)] hover:border-[#F43F5E]/60 hover:text-[#9F1239] dark:hover:text-[#FB7185] whitespace-nowrap",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(LogOut, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "font-mono",
											children: ["@", authUser.username]
										})]
									})
								]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)]/75 px-3.5 py-2 sm:px-6 lg:px-8",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "mx-auto flex max-w-7xl items-center justify-between gap-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex min-w-0 flex-1 items-center gap-2.5 text-xs",
								children: [
									!info.isMock && botsSnapshot && botsSnapshot.bots.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "inline-flex min-w-0 max-w-[220px] sm:max-w-none items-center gap-1.5 text-[var(--md-on-surface-variant)]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Bot, {
											className: "h-3.5 w-3.5 shrink-0 text-[var(--md-primary)]",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("select", {
											"aria-label": "Pilih Bot Aktif",
											value: activeBotId,
											onChange: (e) => void handleSelectActiveBot(e.target.value),
											className: "min-w-0 truncate rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3 py-1.5 sm:py-1 text-xs font-semibold text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none",
											children: botsSnapshot.bots.map((b) => /* @__PURE__ */ import_jsx_runtime.jsxs("option", {
												value: b.id,
												children: [
													b.label,
													" (",
													b.info.connectedPhone ? b.info.connectedPhone : b.info.connectionState,
													")"
												]
											}, b.id))
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "hidden md:flex items-center gap-3 min-w-0",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
												className: "truncate text-[var(--md-on-surface-variant)]",
												children: [
													copy.dashboard.connectedNumberLabel,
													":",
													" ",
													/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
														className: "font-mono text-[var(--md-on-surface)]",
														children: info.connectedPhone ? formatPhoneWithSensor(info.connectedPhone, config.sensorNomor) : copy.dashboard.notConnected
													})
												]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-black/15 dark:text-white/15",
												children: "•"
											}),
											(() => {
												const authDisplay = resolveAuthSessionDisplay({
													info,
													hydrated: infoHydrated,
													language: lang
												});
												return /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "truncate text-[var(--md-on-surface-variant)]",
													children: [
														copy.dashboard.sessionStatusLabel,
														":",
														" ",
														/* @__PURE__ */ import_jsx_runtime.jsx("strong", {
															className: authDisplay.toneClass,
															children: authDisplay.label
														})
													]
												});
											})()
										]
									}),
									!(!info.isMock && botsSnapshot && botsSnapshot.bots.length > 0) && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "md:hidden truncate font-mono text-xs font-medium text-[var(--md-on-surface-variant)]",
										children: info.connectedPhone ? formatPhoneWithSensor(info.connectedPhone, config.sensorNomor) : copy.dashboard.notConnected
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex shrink-0 items-center gap-1.5 sm:gap-2",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: isStartBotButtonDisabled(info, busy),
										onClick: () => void handleStart(),
										"aria-label": copy.controls.start,
										title: copy.controls.start,
										className: "inline-flex h-9 w-9 sm:h-auto sm:w-auto sm:min-h-[32px] items-center justify-center gap-1.5 rounded-full bg-[var(--md-primary-container)] sm:px-3.5 sm:py-1 text-xs font-semibold text-[var(--md-on-primary-container)] hover:brightness-110 disabled:opacity-40",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Play, {
											className: "h-3.5 w-3.5",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "hidden sm:inline",
											children: copy.controls.start
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: busy || info.connectionState === "DISCONNECTED" && info.unifiedConnectionState !== "SESSION_RESTORING",
										onClick: requestStopWithConfirmation,
										"aria-label": copy.controls.stop,
										title: copy.controls.stop,
										className: "inline-flex h-9 w-9 sm:h-auto sm:w-auto sm:min-h-[32px] items-center justify-center gap-1.5 rounded-full bg-[var(--md-surface-container-high)] sm:px-3.5 sm:py-1 text-xs font-medium text-[var(--md-on-surface)] hover:bg-[#F43F5E]/20 hover:text-[#9F1239] dark:hover:text-[#FB7185] disabled:opacity-40",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Square, {
											className: "h-3.5 w-3.5 text-[#9F1239] dark:text-[#FB7185]",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "hidden sm:inline",
											children: copy.controls.stop
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: busy,
										onClick: () => void handleReconnect(),
										"aria-label": copy.controls.reconnect,
										title: copy.controls.reconnect,
										className: "inline-flex h-9 w-9 sm:h-auto sm:w-auto sm:min-h-[32px] items-center justify-center gap-1.5 rounded-full bg-[var(--md-surface-container-high)] sm:px-3.5 sm:py-1 text-xs font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-secondary-container)] hover:text-[var(--md-on-secondary-container)] disabled:opacity-40",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCw, {
											className: "h-3.5 w-3.5 text-[var(--md-primary)]",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "hidden sm:inline",
											children: copy.controls.reconnect
										})]
									})
								]
							})]
						}), actionFeedback && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							role: "alert",
							className: `mx-auto mt-2 flex max-w-7xl items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-xs ${actionFeedback.tone === "error" ? "border-[#F43F5E]/40 bg-[#F43F5E]/12 text-[#9F1239] dark:text-[#FB7185]" : actionFeedback.tone === "success" ? "border-[#10B981]/40 bg-[#10B981]/12 text-[#065F46] dark:text-[#34D399]" : "border-[var(--md-outline)] bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]"}`,
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "min-w-0 break-words",
								children: actionFeedback.message
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => setActionFeedback(null),
								"aria-label": "Tutup pesan",
								className: "shrink-0 rounded-full p-1 hover:bg-black/[0.07] dark:hover:bg-white/10",
								children: /* @__PURE__ */ import_jsx_runtime.jsx(X, {
									className: "h-3.5 w-3.5",
									"aria-hidden": "true"
								})
							})]
						})]
					}),
					releaseStatus?.hasUpdate && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						role: "status",
						"aria-live": "polite",
						className: "border-b border-[#F59E0B]/45 bg-[#F59E0B]/12 px-4 py-2.5 sm:px-8",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 text-xs text-[#92400E] dark:text-[#FBBF24]",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2 min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(BellRing, {
									className: "h-4 w-4 shrink-0",
									"aria-hidden": "true"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-medium leading-snug",
									children: lang === "id" ? `Update tersedia: versi ${releaseStatus.latestVersion} (terpasang ${releaseStatus.currentVersion}).` : `Update available: version ${releaseStatus.latestVersion} (installed ${releaseStatus.currentVersion}).`
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => setUpdateModalOpen(true),
								className: "inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/50 bg-[var(--md-surface-dim)]/60 px-3.5 py-1.5 text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] hover:bg-[#F59E0B]/15 whitespace-nowrap",
								children: /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: lang === "id" ? "Download Update" : "Download Update" })
							})]
						})
					}),
					shouldDisplayBackendStatusBanner({
						isMock: info.isMock,
						hydrated: infoHydrated,
						backendReachable,
						reliabilitySnap,
						localRuntimeStatus
					}) && (() => {
						const isStarting = reliabilitySnap.lifecycleState === "STARTING";
						const isRestarting = reliabilitySnap.lifecycleState === "RESTARTING";
						const isErrorState = reliabilitySnap.lifecycleState === "ERROR";
						const isTransitional = isStarting || isRestarting;
						const diag = reliabilitySnap.lastError;
						const restartDetail = reliabilitySnap.restartReason || localRuntimeStatus?.restartReason;
						const bannerMsg = isStarting ? lang === "id" ? "Backend Node.js lokal sedang memulai layanan (STARTING). Mohon tunggu sebentar..." : "Local Node.js backend is starting (STARTING). Please wait a moment..." : isRestarting ? lang === "id" ? `Backend Node.js sedang restart terkoordinasi dan memulihkan koneksi otomatis (RESTARTING)${restartDetail ? ` · ${restartDetail}` : ""}...` : `Node.js backend is restarting safely and recovering connection automatically (RESTARTING)${restartDetail ? ` · ${restartDetail}` : ""}...` : isErrorState && (localRuntimeStatus?.lastError || diag?.message) ? lang === "id" ? `Runtime Node.js lokal berhenti karena error fatal: ${localRuntimeStatus?.lastError || diag?.message}` : `Local Node.js runtime stopped due to fatal error: ${localRuntimeStatus?.lastError || diag?.message}` : isLocalEmbeddedAndroidMode() && localRuntimeStatus?.lastError ? lang === "id" ? `Runtime Node.js lokal Android error: ${localRuntimeStatus.lastError}` : `Local Android Node.js runtime error: ${localRuntimeStatus.lastError}` : diag?.message ? diag.message : lang === "id" ? "Backend Node.js (/api/bot/*) belum terjangkau. Pastikan server CUYARA aktif atau coba hubungkan ulang." : "Node.js backend (/api/bot/*) is unreachable. Ensure the CUYARA server is active or retry connection.";
						return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							role: "status",
							"aria-live": "polite",
							className: `border-b px-4 py-2 sm:px-8 ${isTransitional ? "border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]" : "border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]"}`,
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-start sm:items-center gap-2 min-w-0",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, {
										className: "h-4 w-4 shrink-0 mt-0.5 sm:mt-0",
										"aria-hidden": "true"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0 space-y-0.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-medium leading-snug",
											children: bannerMsg
										}), diag && !isTransitional && /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-mono text-[11px] opacity-85",
											children: [
												"[",
												diag.localTime,
												"] ",
												reliabilitySnap.lifecycleState,
												" · ",
												diag.category,
												diag.httpStatus !== null ? ` · HTTP ${diag.httpStatus}` : "",
												diag.correlationId ? ` · id:${diag.correlationId}` : ""
											]
										})]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: retryingBackend,
										onClick: () => void handleRetryBackendConnection(),
										className: "inline-flex items-center gap-1.5 rounded-full border border-current/35 bg-[var(--md-surface-dim)]/65 px-3 py-1 text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] disabled:opacity-50",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCw, {
											className: `h-3 w-3 ${retryingBackend ? "animate-spin" : ""}`,
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: retryingBackend ? lang === "id" ? "Memulihkan..." : "Recovering..." : lang === "id" ? "Coba Lagi" : "Retry" })]
									}), isLocalEmbeddedAndroidMode() ? /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: handleRestartLocalRuntime,
										className: "rounded-full border border-current/35 bg-[var(--md-surface-dim)]/65 px-3 py-1 text-xs font-semibold",
										children: "Restart Runtime Lokal"
									}) : /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => handleOpenSystemControlTab("recovery"),
										className: "rounded-full border border-current/35 bg-[var(--md-surface-dim)]/65 px-3 py-1 text-xs font-semibold",
										children: lang === "id" ? "Pusat Pemulihan" : "Recovery Center"
									})]
								})]
							})
						});
					})(),
					/* @__PURE__ */ import_jsx_runtime.jsx("main", {
						className: "mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 pt-6 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] sm:px-8 sm:pt-8 lg:pb-8",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(ErrorBoundary, {
							resetKey: `${activeSection}:${activeBotId}:${navEpoch}`,
							title: lang === "id" ? "Halaman gagal ditampilkan" : "Failed to render page",
							description: lang === "id" ? "Terjadi kesalahan saat memuat atau merender halaman ini. Sesi WhatsApp dan data Anda tetap aman." : "An error occurred while loading or rendering this section. Your WhatsApp session remains safe.",
							retryLabel: lang === "id" ? "Muat Ulang Halaman" : "Reload Page",
							backToDashboardLabel: lang === "id" ? "Kembali ke Dashboard" : "Back to Dashboard",
							onReset: () => setNavEpoch((prev) => prev + 1),
							onBackToDashboard: () => navigateToSection("dashboard"),
							children: /* @__PURE__ */ import_jsx_runtime.jsx(import_react.Suspense, {
								fallback: /* @__PURE__ */ import_jsx_runtime.jsx(RouteSuspenseGuard, {
									language: lang,
									onRetry: () => setNavEpoch((prev) => prev + 1),
									onBackToDashboard: () => navigateToSection("dashboard")
								}, `suspense-${activeSection}-${navEpoch}`),
								children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									"data-active-section": activeSection,
									className: "min-w-0 w-full space-y-6",
									children: [
										activeSection === "dashboard" && /* @__PURE__ */ import_jsx_runtime.jsx(ErrorBoundary, {
											resetKey: `${activeBotId}:${navEpoch}`,
											children: /* @__PURE__ */ import_jsx_runtime.jsx(BotDashboardView, {
												info,
												infoHydrated,
												config,
												logs,
												busy,
												backendReachable,
												wsConnected: !info.isMock && wsConnected,
												localRuntimeStatus,
												systemMonitor,
												analyticsSnapshot,
												pluginSnapshot: pluginRegistry,
												pluginRegistryState,
												onRetryPluginRegistry: () => void refreshPluginRegistry(),
												preferences: corePrefs,
												onChangeExperienceMode: (mode) => handleUpdateCorePrefs({ experienceMode: mode }),
												onOpenTechnicalDrawer: handleOpenTechnicalDrawer,
												onOpenSystemControlTab: handleOpenSystemControlTab,
												onRestartLocalRuntime: isLocalEmbeddedAndroidMode() ? handleRestartLocalRuntime : void 0,
												onStart: () => void handleStart(),
												onStop: requestStopWithConfirmation,
												onReconnect: () => void handleReconnect(),
												pairingSuccessNotice,
												onDismissPairingSuccessNotice: () => setPairingSuccessNotice(null),
												releaseStatus,
												reliabilityStatus,
												onOpenWelcome: () => setWelcomeOpen(true),
												onOpenBackgroundSetup: () => {
													setReliabilityStatus(reliabilityAdapter.getStatus());
													setReliabilityOpen(true);
												},
												onNavigate: (section) => navigateToSection(section)
											})
										}),
										activeSection === "bots" && /* @__PURE__ */ import_jsx_runtime.jsx(MultiBotView, {
											language: lang,
											isMock: info.isMock,
											userRole: authUser?.role ?? "ADMIN",
											activeBotId,
											botsSnapshot,
											sensorNomor: config.sensorNomor,
											onRefreshMultiBots: refreshMultiBots,
											onSelectActiveBot: handleSelectActiveBot,
											onNavigatePairing: () => navigateToSection("pairing")
										}),
										activeSection === "pairing" && /* @__PURE__ */ import_jsx_runtime.jsx(PairingSessionView, {
											info,
											infoHydrated,
											config,
											qrData,
											busy,
											pairingMode,
											onPairingModeChange: setPairingMode,
											phoneNumber: pairingPhoneNumber,
											onPhoneNumberChange: setPairingPhoneNumber,
											onStart: () => void handleStart(),
											onRequestQr: handleRequestQr,
											onStop: () => void handleStop(),
											onReconnect: () => void handleReconnect(),
											onRequestPairingCode: handleRequestPairingCode,
											onDeleteSession: handleDeleteSession,
											redirectNotice: pairingRedirectNotice,
											onDismissRedirectNotice: () => setPairingRedirectNotice(null),
											onBackToDashboard: () => {
												setPairingRedirectNotice(null);
												navigateToSection("dashboard");
											}
										}, activeBotId),
										activeSection === "features" && /* @__PURE__ */ import_jsx_runtime.jsx(BotFeaturesView, {
											config,
											onUpdateConfig: handleUpdateConfig,
											onExecuteCommand: handleExecuteCommand,
											plugins,
											onUpsertAutoResponder: bridge.upsertAutoResponder ? handleUpsertAutoResponder : void 0,
											onDeleteAutoResponder: bridge.deleteAutoResponder ? handleDeleteAutoResponder : void 0,
											onUpsertScheduledTask: bridge.upsertScheduledTask ? handleUpsertScheduledTask : void 0,
											onDeleteScheduledTask: bridge.deleteScheduledTask ? handleDeleteScheduledTask : void 0,
											onOpenAiSettings: handleOpenGlobalAiSettings
										}, activeBotId),
										activeSection === "lists" && /* @__PURE__ */ import_jsx_runtime.jsx(ListsFilterView, {
											config,
											contacts,
											onUpdateConfig: handleUpdateConfig
										}, activeBotId),
										activeSection === "post-story" && /* @__PURE__ */ import_jsx_runtime.jsx(PostStoryView, {
											info,
											config,
											contacts,
											busy,
											onPostStory: handlePostStory
										}, activeBotId),
										activeSection === "contacts" && /* @__PURE__ */ import_jsx_runtime.jsx(ErrorBoundary, {
											resetKey: activeBotId,
											title: lang === "id" ? "Menu Media & Kontak gagal ditampilkan" : "Failed to render Media & Contacts",
											description: lang === "id" ? "Terjadi kesalahan saat merender daftar media atau kontak. Data WhatsApp Anda tetap aman." : "An error occurred while rendering media or contacts. Your WhatsApp data remains safe.",
											retryLabel: lang === "id" ? "Coba Lagi" : "Retry",
											onReset: () => void refreshBridgeState(),
											children: /* @__PURE__ */ import_jsx_runtime.jsx(ContactsMediaView, {
												botId: activeBotId,
												config,
												contacts,
												capturedMedia,
												busy,
												onSyncContacts: handleSyncContacts,
												onUpdateConfig: handleUpdateConfig,
												getMediaFileUrl: bridge.getMediaFileUrl ? (mediaId, download) => bridge.getMediaFileUrl(mediaId, download) : void 0,
												getMediaThumbnailUrl: bridge.getMediaThumbnailUrl ? (mediaId, width) => bridge.getMediaThumbnailUrl(mediaId, width) : void 0,
												fetchContactsPage: bridge.getContactsPage ? (query, signal) => bridge.getContactsPage(query, signal) : void 0,
												fetchMediaPage: bridge.getCapturedMediaPage ? (query, signal) => bridge.getCapturedMediaPage(query, signal) : void 0
											}, activeBotId)
										}, `err-contacts-${activeBotId}`),
										activeSection === "plugins-ecosystem" && /* @__PURE__ */ import_jsx_runtime.jsx(PluginEcosystemView, {
											language: lang,
											isMock: info.isMock,
											userRole: authUser?.role ?? "ADMIN",
											onSyncConfigState: refreshBridgeState
										}, activeBotId),
										activeSection === "business-store" && /* @__PURE__ */ import_jsx_runtime.jsx(BusinessStoreView, {
											language: lang,
											isMock: info.isMock,
											sensorNomor: config.sensorNomor,
											botsSnapshot
										}),
										activeSection === "payment-settings" && /* @__PURE__ */ import_jsx_runtime.jsx(PaymentSettingsView, {
											language: lang,
											isMock: info.isMock,
											botsSnapshot
										}),
										activeSection === "automation-studio" && /* @__PURE__ */ import_jsx_runtime.jsx(AutomationStudioView, {
											language: lang,
											isMock: info.isMock
										}, activeBotId),
										activeSection === "routing-control" && /* @__PURE__ */ import_jsx_runtime.jsx(ControlRoutingView, {
											language: lang,
											isMock: info.isMock,
											sensorNomor: config.sensorNomor,
											contacts,
											botInfo: info,
											onSyncConfigState: refreshBridgeState
										}, activeBotId),
										activeSection === "private-forwarder" && /* @__PURE__ */ import_jsx_runtime.jsx(PrivateChatForwarderPanel, {
											language: lang,
											isMock: info.isMock,
											sensorNomor: config.sensorNomor,
											contacts,
											botInfo: info
										}, activeBotId),
										activeSection === "scheduler-broadcast" && /* @__PURE__ */ import_jsx_runtime.jsx(SchedulerBroadcastView, {
											language: lang,
											isMock: info.isMock,
											contacts,
											reliabilityAdapter: reliabilityAdapterRef.current ?? void 0,
											onSyncConfigState: refreshBridgeState
										}, activeBotId),
										activeSection === "personal-reminders" && /* @__PURE__ */ import_jsx_runtime.jsx(PersonalReminderTodoView, {
											language: lang,
											isMock: info.isMock,
											botId: activeBotId,
											contacts,
											reliabilityAdapter: reliabilityAdapterRef.current ?? void 0
										}, activeBotId),
										activeSection === "personal-vault" && /* @__PURE__ */ import_jsx_runtime.jsx(PersonalVaultView, {
											language: lang,
											isMock: info.isMock,
											botId: activeBotId,
											sensorNomor: config.sensorNomor
										}, activeBotId),
										activeSection === "qr-pdf-tools" && /* @__PURE__ */ import_jsx_runtime.jsx(QrPdfAiToolsView, {
											language: lang,
											isMock: info.isMock,
											initialTab: qrToolsInitialTab
										}, activeBotId),
										activeSection === "student-workspace" && /* @__PURE__ */ import_jsx_runtime.jsx(StudentWorkspaceView, {
											language: lang,
											isMock: info.isMock,
											activeBotId,
											reliabilityAdapter,
											onOpenPdfConverter: () => {
												navigateToSection("qr-pdf-tools", { qrToolsTab: "pdf" });
											}
										}, activeBotId),
										activeSection === "system-control" && /* @__PURE__ */ import_jsx_runtime.jsx(SystemControlView, {
											language: lang,
											isMock: info.isMock,
											info,
											logs,
											activeTab: systemControlTab,
											onTabChange: setSystemControlTab,
											systemMonitorProp: systemMonitor,
											analyticsProp: analyticsSnapshot,
											pluginSnapshot: pluginRegistry,
											localRuntimeStatus,
											reliabilitySnap,
											preferences: corePrefs,
											onUpdatePreferences: handleUpdateCorePrefs,
											onResetPreferences: handleResetCorePrefs,
											config,
											onUpdateConfig: handleUpdateConfig,
											onOpenTechnicalDrawer: handleOpenTechnicalDrawer,
											onProbeBackend: handleRetryBackendConnection,
											onReconnectWhatsApp: handleReconnect,
											onRestartLocalRuntime: isLocalEmbeddedAndroidMode() ? handleRestartLocalRuntime : void 0,
											onOpenDiagnostics: () => {
												setReliabilityStatus(reliabilityAdapter.getStatus());
												setReliabilityOpen(true);
											},
											onOpenAbout: () => navigateToSection("about"),
											batteryMode: config.batteryMode ?? "BALANCED",
											onChangeBatteryMode: (batteryMode) => handleUpdateConfig({ batteryMode }),
											onSyncConfigState: refreshBridgeState,
											onOwnerStatusChanged: refreshAuthStatus,
											onOpenAiSettings: handleOpenGlobalAiSettings,
											onOwnerLocked: () => {
												setOwnerSecurity((prev) => prev ? {
													...prev,
													locked: true,
													unlocked: false,
													reauthValid: false
												} : prev);
											}
										}, activeBotId),
										activeSection === "logs" && /* @__PURE__ */ import_jsx_runtime.jsx(LogsBridgeView, {
											info,
											config,
											logs,
											wsConnected: !info.isMock && wsConnected,
											reliabilitySnap,
											onRetryBackend: handleRetryBackendConnection,
											onExecuteCommand: handleExecuteCommand,
											mockController,
											defaultAutoScroll: corePrefs.logAutoScroll,
											retentionLimit: corePrefs.logRetentionLimit,
											onClearLogs: () => {
												bridge.clearLogs?.();
												setLogs([]);
											},
											onRefreshState: refreshBridgeState
										}, activeBotId),
										activeSection === "architecture" && /* @__PURE__ */ import_jsx_runtime.jsx(DependenciesDocsView, {
											config,
											isMock: info.isMock
										}),
										activeSection === "github" && /* @__PURE__ */ import_jsx_runtime.jsx(GitHubPage, {
											releaseStatus,
											checkingUpdate,
											welcomeConfig,
											onRefreshUpdateCheck: () => void handleCheckForUpdates(true),
											onOpenUpdateModal: () => setUpdateModalOpen(true),
											onPreviewWelcome: () => setWelcomeOpen(true)
										}),
										activeSection === "about" && /* @__PURE__ */ import_jsx_runtime.jsx(AboutView, {
											language: lang,
											reliabilityStatus,
											reliabilityAdapter,
											onOpenBackgroundSetup: () => {
												setReliabilityStatus(reliabilityAdapter.getStatus());
												setReliabilityOpen(true);
											}
										})
									]
								}, `${activeSection}:${activeBotId}`)
							})
						})
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("nav", {
						"aria-label": "Quick Mobile Navigation",
						className: "fixed inset-x-3 bottom-[calc(0.65rem+env(safe-area-inset-bottom,0px))] z-30 mx-auto grid max-w-md grid-cols-5 items-center rounded-full border border-[var(--md-outline-variant)] lg-nav-glass px-1.5 py-1 shadow-[0_14px_40px_rgba(0,0,0,0.48)] lg:hidden",
						children: [[
							{
								id: "dashboard",
								label: lang === "id" ? "Home" : "Home",
								icon: LayoutDashboard
							},
							{
								id: "bots",
								label: lang === "id" ? "Bots" : "Bots",
								icon: Bot
							},
							{
								id: "pairing",
								label: lang === "id" ? "Pair" : "Pair",
								icon: QrCode
							},
							{
								id: "logs",
								label: lang === "id" ? "Log" : "Logs",
								icon: ScrollText
							}
						].map((dockItem) => {
							const DockIcon = dockItem.icon;
							const active = activeSection === dockItem.id;
							return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								"aria-current": active ? "page" : void 0,
								onClick: () => navigateToSection(dockItem.id),
								className: `flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[11px] font-medium transition-colors ${active ? "text-[var(--md-on-secondary-container)] font-semibold" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: `flex h-7 w-12 items-center justify-center rounded-full transition-colors ${active ? "m3-active-pill text-[var(--md-primary)]" : "border border-transparent"}`,
									children: /* @__PURE__ */ import_jsx_runtime.jsx(DockIcon, {
										className: "h-[18px] w-[18px]",
										"aria-hidden": "true"
									})
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "truncate",
									children: dockItem.label
								})]
							}, dockItem.id);
						}), (() => {
							const isDrawerSectionActive = mobileNavOpen || activeSection !== "dashboard" && activeSection !== "bots" && activeSection !== "pairing" && activeSection !== "logs";
							return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => setMobileNavOpen(true),
								"aria-expanded": mobileNavOpen,
								"aria-controls": "mobile-nav-drawer",
								"aria-label": lang === "id" ? "Buka semua menu" : "Open all menus",
								className: `flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[11px] font-medium transition-colors ${isDrawerSectionActive ? "text-[var(--md-on-secondary-container)] font-semibold" : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: `flex h-7 w-12 items-center justify-center rounded-full transition-colors ${isDrawerSectionActive ? "m3-active-pill text-[var(--md-primary)]" : "border border-transparent"}`,
									children: /* @__PURE__ */ import_jsx_runtime.jsx(Menu, {
										className: "h-[18px] w-[18px]",
										"aria-hidden": "true"
									})
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "truncate",
									children: lang === "id" ? "Menu" : "Menu"
								})]
							});
						})()]
					})
				]
			})
		]
	});
}
// src/main.tsx
import_client.createRoot(document.getElementById("root")).render(/* @__PURE__ */ import_jsx_runtime.jsx(ErrorBoundary, {
	fullScreen: true,
	title: "Aplikasi mengalami kendala tampilan",
	description: "Terjadi kesalahan tak terduga saat merender antarmuka. Data dan sesi WhatsApp Anda tetap aman.",
	retryLabel: "Muat Ulang Tampilan",
	children: /* @__PURE__ */ import_jsx_runtime.jsx(App, {})
}));
export { PagedLoaderController as $, GraduationCap as $t, isStartBotButtonDisabled as A, Send as At, normalizePhoneNumberInput as B, Package as Bt, ConfirmActionModal as C, Smartphone as Ct, ScannableQrSvg as D, ShieldBan as Dt, PulseStatusDot as E, ShieldCheck as Et, setActiveBusinessRole as F, Radio as Ft, exportNativeMigrationFile as G, LocateFixed as Gt, createDefaultPreviewStatus as H, MessageCircle as Ht, AUTOREADSTORY_SOURCE_REPO as I, Power as It, pickNativeMigrationFile as J, Languages as Jt, hasNativeMigrationFileExporter as K, LifeBuoy as Kt, DEFAULT_AUTOREADSTORY_CONFIG as L, PlugZap as Lt, UI_COPY as M, RotateCw as Mt, controlApiClient as N, RotateCcw as Nt, DEFAULT_CORE_PREFERENCES as O, ShieldAlert as Ot, getActiveBusinessRole as P, RefreshCw as Pt, subscribeAppPermissions as Q, Globe as Qt, DEFAULT_EMOJI_PRESETS as R, Play as Rt, CoreStatusTag as S, Activity as Sn, Sparkles as St, BotConnectionStateBadge as T, SlidersVertical as Tt, createSystemReliabilityBridge as U, MapPin as Ut, validateWhatsAppPhoneInput as V, Moon as Vt, detectOemDiagnosticProfile as W, Lock as Wt, requestNativeBluetoothPermission as X, Info as Xt, readAppPermissionsStatus as Y, KeyRound as Yt, requestNativeLocationPermission as Z, Heart as Zt, CoreCard as _, Bell as _n, User as _t, GitHubGlyph as a, Eye as an, groupMediaByDate as at, CoreSectionHeader as b, ArrowRight as bn, Sun as bt, formatIndonesianTimeOnly as c, Download as cn, normalizeContactRecord as ct, GITHUB_RELEASES_PAGE_URL as d, Copy as dn, paginateAndFilterMedia as dt, GitBranch as en, formatFriendlyFetchError as et, formatInstalledVersionLabel as f, Check as fn, savePersistedContactsMediaState as ft, CoreActionButton as g, Blocks as gn, Users as gt, isPreReleaseVersion as h, BookOpen as hn, Wifi as ht, syncMandatoryDeviceLocationToBackend as i, FilePlus2 as in, groupContactsByMode as it, resolveAuthSessionDisplay as j, Search as jt, hasPersistedBotSession as k, Settings as kt, formatLocalIsoDateSlug as l, CreditCard as ln, normalizeMediaRecord as lt, getReleaseChannelLabel as m, Bot as mn, Workflow as mt, formatLocationCoordinates as n, FolderLock as nn, getMediaKindLabel as nt, formatIndonesianDateTime as o, EyeOff as on, groupMediaByKind as ot, getInstalledAppVersionInfo as p, CalendarClock as pn, MATERIAL_YOU_SEEDS as pt, hasNativeMigrationFilePicker as q, LayoutDashboard as qt, openDeviceLocationSettings as r, FolderArchive as rn, getPersistedContactsMediaState as rt, formatIndonesianDateTimeWithZone as s, ExternalLink as sn, isSafeMediaUrl as st, captureOnDemandDeviceLocation as t, Forward as tn, getContactAvatarInitials as tt, COMMUNITY_WHATSAPP_URL as u, Cpu as un, paginateAndFilterContacts as ut, CoreEmptyState as v, BellRing as vn, Thermometer as vt, AppMark as w, SlidersHorizontal as wt, CoreStatTile as x, AlarmClock as xn, Store as xt, CoreErrorBanner as y, BatteryCharging as yn, Terminal as yt, formatPhoneWithSensor as z, PhoneOff as zt };
