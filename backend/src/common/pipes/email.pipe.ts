import { ArgumentMetadata, Injectable, PipeTransform } from "@nestjs/common";
export class NormalizeEmailPipe implements PipeTransform<string, string>{
    transform(value: string): string {
        if(!value) return value;
        return value.trim().toLowerCase();
    }
    
}