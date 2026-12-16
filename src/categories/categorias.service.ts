import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoriaDto } from './dto/create-categoria.dto';
import { UpdateCategoriaDto } from './dto/update-categoria.dto';

@Injectable()
export class CategoriasService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCategoriaDto) {
    const nombreLimpio = dto.nombre.trim();

    const existente = await this.prisma.categoria.findUnique({
      where: { nombre: nombreLimpio },
    });
// valida que no exista otra con el mismo nombre
    if (existente) {
      throw new ConflictException(
        `Ya existe una categoría con el nombre "${nombreLimpio}"`,
      );
    }

    const descripcionLimpia = dto.descripcion?.trim() || undefined;

    return this.prisma.categoria.create({
      data: {
        nombre: nombreLimpio,
        descripcion: descripcionLimpia,
      },
    });
  }

  async findAll(soloActivas = false) {
    return this.prisma.categoria.findMany({
      where: soloActivas ? { activa: true } : undefined,
      orderBy: { nombre: 'asc' },
    });
  }

  async findOne(id: number, soloActiva = false) {
    const categoria = await this.prisma.categoria.findUnique({
      where: { id },
    });

    if (!categoria || (soloActiva && !categoria.activa)) {
      throw new NotFoundException(`Categoría #${id} no encontrada`);
    }

    return categoria;
  }

  async update(id: number, dto: UpdateCategoriaDto) {
    await this.findOne(id);

    if (dto.nombre !== undefined) {
      const nombreLimpio = dto.nombre.trim();
      const duplicada = await this.prisma.categoria.findFirst({
        where: {
          nombre: nombreLimpio,
          NOT: { id },
        },
      });

      if (duplicada) {
        throw new ConflictException(
          `Ya existe otra categoría con el nombre "${nombreLimpio}"`,
        );
      }
    }

    return this.prisma.categoria.update({
      where: { id },
      data: {
        ...(dto.nombre !== undefined && { nombre: dto.nombre.trim() }),
        ...(dto.descripcion !== undefined && {
          descripcion: dto.descripcion.trim() || null,
        }),
        ...(dto.activa !== undefined && { activa: dto.activa }),
      },
    });
  }

  async deactivate(id: number) {
    await this.findOne(id);

    return this.prisma.categoria.update({
      where: { id },
      data: { activa: false },
    });
  }
}