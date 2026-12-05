import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { CreateLabelTemplateDto, UpdateLabelTemplateDto } from './label-template.dto';

/**
 * The global ValidationPipe runs with `enableImplicitConversion`: an
 * `unknown[]` property is reflected as `Array`, and class-transformer turned
 * every element of the design into `[]` before the service saw it.
 */
describe('label template DTOs under the global pipe', () => {
  const elements = [{ id: 'a', type: 'line', x: 1, y: 1, w: 2, h: 0.3 }];

  it.each([CreateLabelTemplateDto, UpdateLabelTemplateDto])('%p keeps the elements as sent', (Dto) => {
    const dto = plainToInstance(Dto, { name: 'A', elements }, { enableImplicitConversion: true });
    expect(dto.elements).toEqual(elements);
  });
});
