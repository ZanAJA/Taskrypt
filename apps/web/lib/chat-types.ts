export type ChatMessage={id:string;thread:string;sender:string;text:string;created:number;deleted?:boolean};
export type ChatThread={id:string;members:string[];created:number;updated:number;read:Record<string,number>;status?:"request"|"active";requestedBy?:string};
export type ChatPerson={id:string;name:string;avatar?:string};
export type ChatData={me:string;threads:(ChatThread&{person:ChatPerson;unread:number;preview:string;status:"request"|"active"})[];messages:ChatMessage[];hasMore:boolean;unread:number;people:ChatPerson[]};
