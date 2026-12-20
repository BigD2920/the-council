import { AGENT_OPTIONS, SELFWORK_TRACKS, SELF_IMPROVEMENT_TASK, extractAgentLabel, hasAnyAgent, planPrompt, runPrompt } from "./selfwork-ui.js";
import { TASK_STATES, ensureSoundPrefs, notifyTaskTransition, playTaskTone, renderProgressBar } from "./selfwork-uitvoering.js";
import { COOLDOWN_OPTIONS, addTask, buildHandoffPrompt, cleanCliError, ensureAutoResumePrefs, ensureTasks, formatCooldownRemaining, isUsageLimitError, parseCheckpointError, prLink } from "./selfwork-taken.js";
import { taskErrorCard } from "./error-card.js";
import { attentionInfo, attentionStrip, formatWaiting, sortTasksForAttention } from "./task-attention.js";
import { taskTimelineHtml } from "./task-timeline.js";
import { attentionTasks, maybeNotify, shouldNotify } from "./attention-notify.js";