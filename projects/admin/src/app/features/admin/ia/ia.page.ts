import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

import type {
  ChangeResponse,
  ConnexionResponse,
  EssaiResponse,
  FournisseurResponse,
  LectureResponse,
  ModeleCentreResponse,
  ModeleResponse,
  RouteResponse,
  UsageLineResponse,
} from '../../../core/api/api-models';
import { SpaceHeader } from '../../../core/layout/space-header';
import { UnsavedChangesRegistry } from '../../../core/unsaved-changes/unsaved-changes.registry';
import { httpErrorMessage } from '../../../shared/http-error-message/http-error-message';
import { AiConnectionsService } from './data-access/ai-connections.service';
import { AiRoutesService } from './data-access/ai-routes.service';

/**
 * Zone pour régler les besoins, lire la consommation, et essayer une connexion.
 * Les noms, les paires, les totaux et les dates viennent de l'API.
 */
@Component({
  selector: 'app-ia-page',
  imports: [MatButtonModule, SpaceHeader],
  templateUrl: './ia.page.html',
  styleUrl: './ia.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IaPage implements OnInit {
  private readonly api = inject(AiConnectionsService);
  private readonly routesApi = inject(AiRoutesService);
  private readonly unsaved = inject(UnsavedChangesRegistry);

  readonly connections = signal<ConnexionResponse[]>([]);
  readonly catalogs = signal<LectureResponse[]>([]);
  readonly providers = signal<FournisseurResponse[]>([]);
  readonly providerQuery = signal('');
  readonly provider = signal('');
  readonly modelQuery = signal('');
  readonly model = signal('');
  readonly apiKey = signal('');
  readonly routes = signal<RouteResponse[]>([]);
  readonly modeles = signal<ModeleCentreResponse[]>([]);
  readonly centreActif = signal(false);
  readonly besoinCode = signal('');
  readonly besoinLabel = signal('');
  readonly besoinConnection = signal('');
  readonly usageFrom = signal('');
  readonly usageTo = signal('');
  readonly usageLines = signal<UsageLineResponse[]>([]);
  readonly changes = signal<ChangeResponse[]>([]);
  readonly consigneDraft = signal<Record<string, string>>({});
  readonly routeConnectionDraft = signal<Record<string, string>>({});
  readonly error = signal<string | null>(null);
  readonly trials = signal<Record<number, EssaiResponse>>({});
  readonly loading = signal(true);

  readonly providerSuggestions = computed(() => {
    const query = this.providerQuery().trim().toLowerCase();
    if (query.length === 0 || this.providerChosen(query)) {
      return [];
    }
    return this.providers().filter((item) => this.providerMatchesQuery(item, query)).slice(0, 8);
  });

  readonly usable = computed(() => this.connections().filter((item) => item.testSucceeded === true));

  readonly modelSuggestions = computed(() => {
    const selected = this.providers().find((item) => item.code === this.provider());
    if (selected == null) {
      return [];
    }
    const models = selected.models ?? [];
    const query = this.modelQuery().trim().toLowerCase();
    if (query.length === 0) {
      return models.slice(0, 12);
    }
    if (this.modelChosen(selected, query)) {
      return [];
    }
    return models.filter((item) => this.modelMatches(item, query)).slice(0, 12);
  });

  ngOnInit(): void {
    this.reload();
    this.loadCatalog();
    this.loadRoutes();
    this.loadUsage('', '');
    this.loadChanges();
  }

  inputValue(event: Event): string {
    const target = event.target;
    return target instanceof HTMLInputElement ? target.value : '';
  }

  textValue(event: Event): string {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      return target.value;
    }
    return '';
  }

  selectValue(event: Event): string {
    const target = event.target;
    return target instanceof HTMLSelectElement ? target.value : '';
  }

  chooseProvider(event: Event): void {
    this.typeProvider(this.inputValue(event));
  }

  pickProvider(item: FournisseurResponse): void {
    this.provider.set(item.code ?? '');
    this.providerQuery.set(item.name ?? item.code ?? '');
    this.model.set('');
    this.modelQuery.set('');
    this.unsaved.markDirty('IA — connexion');
  }

  typeModel(value: string): void {
    this.modelQuery.set(value);
    const selected = this.providers().find((item) => item.code === this.provider());
    const match = (selected?.models ?? []).find((item) => this.sameText(item.name, value) || this.sameText(item.id, value));
    this.model.set(match?.id ?? value);
    this.unsaved.markDirty('IA — connexion');
  }

  pickModel(item: ModeleResponse): void {
    this.model.set(item.id ?? '');
    this.modelQuery.set(item.name ?? item.id ?? '');
    this.unsaved.markDirty('IA — connexion');
  }

  onApiKeyInput(event: Event): void {
    this.apiKey.set(this.inputValue(event));
    this.unsaved.markDirty('IA — connexion');
  }

  onBesoinLabelInput(event: Event): void {
    this.besoinLabel.set(this.inputValue(event));
    this.unsaved.markDirty('IA — besoin');
  }

  onBesoinCodeInput(event: Event): void {
    this.besoinCode.set(this.inputValue(event));
    this.unsaved.markDirty('IA — besoin');
  }

  onBesoinConnectionChange(event: Event): void {
    this.besoinConnection.set(this.selectValue(event));
    this.unsaved.markDirty('IA — besoin');
  }

  onKeyEditInput(): void {
    this.unsaved.markDirty('IA — connexion');
  }

  createBesoin(): void {
    this.error.set(null);
    this.unsaved.setSaving(true);
    const chosen = this.connectionById(this.besoinConnection());
    const centre = this.modeleById(this.besoinConnection());
    this.routesApi
      .create({
        code: this.besoinCode(),
        label: this.besoinLabel(),
        provider: centre?.provider ?? chosen?.provider ?? '',
        model: centre?.model ?? chosen?.model ?? '',
        modelId: centre?.id ?? '',
      })
      .subscribe({
        next: () => {
          this.unsaved.setSaving(false);
          this.unsaved.markClean();
          this.besoinCode.set('');
          this.besoinLabel.set('');
          this.besoinConnection.set('');
          this.loadRoutes();
          this.loadChanges();
        },
        error: (err: HttpErrorResponse) => {
          this.unsaved.setSaving(false);
          this.error.set(httpErrorMessage(err, "Le besoin n'a pas pu être enregistré."));
          this.loadRoutes();
        },
      });
  }

  changeRoute(route: RouteResponse, event: Event): void {
    event.preventDefault();
    if (route.code == null) {
      return;
    }
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) {
      return;
    }
    const chosen = this.connectionById(this.shownConnection(route));
    const centre = this.modeleById(this.shownConnection(route));
    this.error.set(null);
    this.unsaved.setSaving(true);
    this.routesApi
      .change(route.code, centre?.provider ?? chosen?.provider ?? '', centre?.model ?? chosen?.model ?? '', centre?.id ?? '')
      .subscribe({
      next: () => {
        this.unsaved.setSaving(false);
        this.unsaved.markClean();
        this.loadRoutes();
        this.loadChanges();
      },
      error: (err: HttpErrorResponse) => {
        this.unsaved.setSaving(false);
        this.error.set(httpErrorMessage(err, "Le modèle n'a pas pu être changé."));
        this.loadRoutes();
      },
    });
  }

  toggle(route: RouteResponse): void {
    if (route.code == null) {
      return;
    }
    this.error.set(null);
    this.routesApi.active(route.code, route.active !== true).subscribe({
      next: () => this.loadRoutes(),
      error: (err: HttpErrorResponse) => {
        this.error.set(httpErrorMessage(err, "Le besoin n'a pas pu être modifié."));
      },
    });
  }

  shownConsigne(route: RouteResponse): string {
    const code = route.code ?? '';
    return this.consigneDraft()[code] ?? route.consigne ?? '';
  }

  typeConsigne(route: RouteResponse, event: Event): void {
    const code = route.code ?? '';
    const value = this.textValue(event);
    this.consigneDraft.update((current) => ({ ...current, [code]: value }));
    this.unsaved.markDirty('IA — consigne');
  }

  saveConsigne(route: RouteResponse): void {
    const code = route.code;
    if (code == null) {
      return;
    }
    this.error.set(null);
    this.unsaved.setSaving(true);
    this.routesApi.consigne(code, this.shownConsigne(route)).subscribe({
      next: () => {
        this.unsaved.setSaving(false);
        this.unsaved.markClean();
        this.forgetConsigneDraft(code);
        this.loadRoutes();
      },
      error: (err: HttpErrorResponse) => {
        this.unsaved.setSaving(false);
        this.forgetConsigneDraft(code);
        this.error.set(httpErrorMessage(err, "La consigne n'a pas pu être enregistrée."));
        this.loadRoutes();
      },
    });
  }

  connectionChoice(connection: ConnexionResponse): string {
    return connection.id == null ? '' : String(connection.id);
  }

  proposals(route: RouteResponse): ConnexionResponse[] {
    return this.usable().filter((item) => !this.samePair(item, route));
  }

  propositionsCentre(route: RouteResponse): ModeleCentreResponse[] {
    return this.modeles().filter((item) => item.id !== route.linkedModelId);
  }

  choixCentre(): boolean {
    return this.centreActif();
  }

  shownConnection(route: RouteResponse): string {
    const code = route.code ?? '';
    const draft = this.routeConnectionDraft()[code];
    if (draft == null || draft === this.matchedConnection(route)) {
      return '';
    }
    return draft;
  }

  pickRouteConnection(route: RouteResponse, event: Event): void {
    const code = route.code ?? '';
    this.routeConnectionDraft.update((current) => ({ ...current, [code]: this.selectValue(event) }));
    this.unsaved.markDirty('IA — connexion');
  }

  private matchedConnection(route: RouteResponse): string {
    if (this.choixCentre()) {
      return route.linkedModelId ?? '';
    }
    const match = this.usable().find(
      (item) => item.provider === route.provider && item.model === route.model,
    );
    return match == null ? '' : this.connectionChoice(match);
  }

  private samePair(connection: ConnexionResponse, route: RouteResponse): boolean {
    return connection.provider === route.provider && connection.model === route.model;
  }

  readUsage(event: Event): void {
    event.preventDefault();
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) {
      return;
    }
    const data = new FormData(form);
    this.loadUsage(String(data.get('from') ?? ''), String(data.get('to') ?? ''));
  }

  create(): void {
    this.error.set(null);
    this.unsaved.setSaving(true);
    this.api
      .create({
        provider: this.provider(),
        model: this.model(),
        apiKey: this.apiKey(),
      })
      .subscribe({
        next: () => {
          this.unsaved.setSaving(false);
          this.unsaved.markClean();
          this.apiKey.set('');
          this.reload();
        },
        error: (err: HttpErrorResponse) => {
          this.unsaved.setSaving(false);
          this.error.set(httpErrorMessage(err, "La connexion n'a pas pu être enregistrée."));
        },
      });
  }

  test(connection: ConnexionResponse): void {
    if (connection.id == null) {
      return;
    }
    const id = connection.id;
    this.error.set(null);
    this.api.test(id).subscribe({
      next: (result) => {
        this.trials.update((current) => ({ ...current, [id]: result }));
        this.reload();
        this.loadRoutes();
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(httpErrorMessage(err, "L'essai n'a pas pu partir."));
      },
    });
  }

  replaceKey(connection: ConnexionResponse, event: Event): void {
    event.preventDefault();
    if (connection.id == null) {
      return;
    }
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) {
      return;
    }
    const apiKey = String(new FormData(form).get('apiKey') ?? '');
    const id = connection.id;
    this.error.set(null);
    this.unsaved.setSaving(true);
    this.api.replaceKey(id, apiKey).subscribe({
      next: () => {
        this.unsaved.setSaving(false);
        this.unsaved.markClean();
        form.reset();
        this.clearTrial(id);
        this.reload();
        this.loadRoutes();
      },
      error: (err: HttpErrorResponse) => {
        this.unsaved.setSaving(false);
        this.error.set(httpErrorMessage(err, "La clé n'a pas pu être remplacée."));
      },
    });
  }

  remove(connection: ConnexionResponse): void {
    if (connection.id == null) {
      return;
    }
    const id = connection.id;
    this.error.set(null);
    this.api.remove(id).subscribe({
      next: () => {
        this.clearTrial(id);
        this.reload();
        this.loadRoutes();
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(httpErrorMessage(err, "La connexion n'a pas pu être supprimée."));
      },
    });
  }

  markDefault(connection: ConnexionResponse): void {
    if (connection.id == null) {
      return;
    }
    this.error.set(null);
    this.api.markDefault(connection.id).subscribe({
      next: () => this.reload(),
      error: (err: HttpErrorResponse) => {
        this.error.set(httpErrorMessage(err, "La marque n'a pas pu être déplacée."));
      },
    });
  }

  trial(id: number | undefined): EssaiResponse | null {
    if (id == null) {
      return null;
    }
    return this.trials()[id] ?? null;
  }

  private connectionById(id: string): ConnexionResponse | undefined {
    return this.usable().find((item) => String(item.id) === id);
  }

  private modeleById(id: string): ModeleCentreResponse | undefined {
    return this.modeles().find((item) => item.id === id);
  }

  private clearTrial(id: number): void {
    this.trials.update((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  private typeProvider(value: string): void {
    this.providerQuery.set(value);
    const match = this.providers().find(
      (item) => this.sameText(item.name, value) || this.sameText(item.code, value),
    );
    if (match?.code !== this.provider()) {
      this.model.set('');
      this.modelQuery.set('');
    }
    this.provider.set(match?.code ?? value);
    this.unsaved.markDirty('IA — connexion');
  }

  private providerChosen(query: string): boolean {
    const selected = this.providers().find((item) => item.code === this.provider());
    return selected != null && (selected.name ?? selected.code ?? '').toLowerCase() === query;
  }

  private providerMatchesQuery(item: FournisseurResponse, query: string): boolean {
    return (item.name ?? '').toLowerCase().includes(query) || (item.code ?? '').toLowerCase().includes(query);
  }

  private modelChosen(selected: FournisseurResponse, query: string): boolean {
    const model = (selected.models ?? []).find((item) => item.id === this.model());
    if (model == null) {
      return false;
    }
    return (model.name ?? model.id ?? '').toLowerCase() === query;
  }

  private sameText(left: string | undefined, right: string): boolean {
    return (left ?? '').toLowerCase() === right.trim().toLowerCase();
  }

  private modelMatches(item: ModeleResponse, query: string): boolean {
    return (item.name ?? '').toLowerCase().includes(query) || (item.id ?? '').toLowerCase().includes(query);
  }

  private reload(): void {
    this.api.list().subscribe({
      next: (connections) => {
        this.connections.set(connections);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(httpErrorMessage(err, 'Connexions indisponibles.'));
      },
    });
  }

  private loadCatalog(): void {
    this.api.catalog().subscribe({
      next: (body) => {
        this.catalogs.set(body.catalogs ?? []);
        this.providers.set(body.providers ?? []);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(httpErrorMessage(err, 'Catalogue indisponible.'));
      },
    });
  }

  private loadRoutes(): void {
    this.routesApi.list().subscribe({
      next: (body) => {
        this.routes.set(body.routes ?? []);
        this.centreActif.set(body.models !== undefined);
        this.modeles.set(body.models ?? []);
        this.consigneDraft.set({});
        this.routeConnectionDraft.set({});
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(httpErrorMessage(err, 'Besoins indisponibles.'));
      },
    });
  }

  private forgetConsigneDraft(code: string): void {
    this.consigneDraft.update((current) => {
      const next = { ...current };
      delete next[code];
      return next;
    });
  }

  private loadUsage(from: string, to: string): void {
    this.routesApi.usage(from, to).subscribe({
      next: (body) => {
        this.usageFrom.set(body.from ?? '');
        this.usageTo.set(body.to ?? '');
        this.usageLines.set(body.lines ?? []);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(httpErrorMessage(err, 'Consommation indisponible.'));
      },
    });
  }

  private loadChanges(): void {
    this.routesApi.changes().subscribe({
      next: (changes) => this.changes.set(changes),
      error: (err: HttpErrorResponse) => {
        this.error.set(httpErrorMessage(err, 'Historique indisponible.'));
      },
    });
  }
}
