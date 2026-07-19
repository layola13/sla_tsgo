export interface User { name: string; }
export function make(name: string): User { return { name }; }
