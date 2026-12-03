# DECISIONS
Decisões de negócio e técnicas já tomadas

## Estado Civil
Não existe módulo, tabela ou endpoints dedicados (`GET /estado-civil` removidos — breaking change para o dropdown).
O estado civil é representado exclusivamente pelo enum `EstadoCivilEnum` da lib `neocatecumenal` (valores: `SOLTEIRO`, `CASADO`, `VIUVO`);
códigos externos `D` e `N` da API sao-pedro serializam como `undefined`.