export const symbols: string[];
export function eurHistory(from:string):Promise<[string,number,number,number,number,number][]>;
export function history(key: string): Promise<[string, number][]>;
export function fx(): Promise<{
  USD: number;
  EUR: number;
  GBP: number;
  date: string;
}>;
