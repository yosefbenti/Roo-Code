// prehooks.ts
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
 * Selects an active intent from active_intents.yaml
 */
export function selectActiveIntent(intentId: string): IntentContext {
	if (!fs.existsSync(INTENTS_FILE)) {
		throw new Error("Pre-Hook Error: No active_intents.yaml found.")
	}

	const file = fs.readFileSync(INTENTS_FILE, "utf8")
	const data = yaml.load(file) as { active_intents: IntentContext[] }

	const selected = data.active_intents.find((i) => i.id === intentId)
	if (!selected) {
		throw new Error(`Pre-Hook Error: Intent ID ${intentId} not found.`)
	}

	return selected
}

/**
 * Pre-Hook check for tool execution
 */
export function preHook(toolName: string, args: { intent_id?: string; path?: string }): IntentContext {
	if (!args.intent_id) {
		throw new Error(`Pre-Hook Blocked: Missing Intent ID for ${toolName}`)
	}

	const context = selectActiveIntent(args.intent_id)

	// Scope check for destructive tools
	const destructiveTools = ["write_file", "delete_file", "exec_command"]
	if (destructiveTools.includes(toolName) && args.path) {
		const target = path.resolve(args.path)
		const allowed = context.owned_scope.some((scope) => {
			const normalizedScope = path.resolve(scope.replace(/\*\*/g, ""))
			return target.startsWith(normalizedScope)
		})

		if (!allowed) {
			throw new Error(`Scope Violation: ${context.id} cannot modify ${target}`)
		}
	}

	return context
}
