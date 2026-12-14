// Shared project-chat scoping rules. Legacy unscoped messages are assigned once
// to the project active during migration; subsequent reads are strictly isolated.
export function assignLegacyChatToProject(messages, projectId) {
  if (!Array.isArray(messages) || !projectId) return Array.isArray(messages) ? messages : [];
  return messages.map(message => message?.projectId ? message : { ...message, projectId });
}
export function messagesForProject(messages, projectId) {
  if (!Array.isArray(messages) || !projectId) return [];
  return messages.filter(message => message?.projectId === projectId);
}
