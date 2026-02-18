// posthook.ts
import * as fs from "fs"
import * as path from "path"
import yaml from "js-yaml"

const ORCH_PATH = path.resolve(".orchestration")
const INTENTS_FILE = path.join(ORCH_PATH, "active_intents.yaml")

export interface IntentContext {
	id: string
	name: string
	owned_scope: string[]
	constraints: string[]
	acceptance_criteria: string[]
}

/**
 * Load active intents from YAML
 */
export function loadActiveIntents(): IntentContext[] {
	if (!fs.existsSync(INTENTS_FILE)) {
		throw new Error("Post-Hook Error: No active_intents.yaml found.")
	}

	const file = fs.readFileSync(INTENTS_FILE, "utf8")
	const data = yaml.load(file) as { active_intents: IntentContext[] }
	return data.active_intents
}

/**
 * Post-Hook check after tool execution
 */
export function postHook(toolName: string, args: { intent_id?: string; path?: string }, success: boolean): void {
	if (!args.intent_id) {
		console.warn(`Post-Hook Warning: Missing Intent ID for ${toolName}`)
		return
	}

	const activeIntents = loadActiveIntents()
	const context = activeIntents.find((i) => i.id === args.intent_id)

	if (!context) {
		console.warn(`Post-Hook Warning: Intent ID ${args.intent_id} not found for ${toolName}`)
		return
	}

	console.log(
		`Post-Hook Log: Tool "${toolName}" executed under intent "${context.id}" - ${success ? "SUCCESS" : "FAILED"}`,
	)

	// Optional: Verify modified path is within owned_scope for destructive tools
	const destructiveTools = ["write_file", "delete_file", "exec_command"]
	if (destructiveTools.includes(toolName) && args.path) {
		const target = path.resolve(args.path)
		const allowed = context.owned_scope.some((scope) => {
			const normalizedScope = path.resolve(scope.replace(/\*\*/g, ""))
			return target.startsWith(normalizedScope)
		})

		if (!allowed) {
			console.warn(`Post-Hook Warning: ${context.id} modified ${target}, which is outside owned_scope`)
		}
	}
}
