import {
  Component,
  OnInit,
  input,
  output,
  viewChild,
  ChangeDetectionStrategy,
  signal,
  effect
} from "@angular/core";
import {
  MatFormField,
  MatLabel,
  MatInput,
  MatSuffix,
  MatError,
  MatHint
} from "@angular/material/input";
import { FormsModule } from "@angular/forms";
import { MatIcon } from "@angular/material/icon";
import { MatMiniFabButton } from "@angular/material/button";
import { FilePondModule, registerPlugin } from "ngx-filepond";
import FilePondPluginImageExifOrientation from "filepond-plugin-image-exif-orientation";
import FilePondPluginFileEncode from "filepond-plugin-file-encode";
import FilePondPluginImageResize from "filepond-plugin-image-resize";
import FilePondPluginImageTransform from "filepond-plugin-image-transform";
import FilePondPluginFileValidateType from "filepond-plugin-file-validate-type";

registerPlugin(
  FilePondPluginImageExifOrientation,
  FilePondPluginFileValidateType,
  FilePondPluginImageResize,
  FilePondPluginImageTransform,
  FilePondPluginFileEncode
);
import { MatGridList, MatGridTile } from "@angular/material/grid-list";

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: "app-img-form",
  templateUrl: "./img-form.component.html",
  styleUrls: ["./img-form.component.scss"],
  imports: [
    MatFormField,
    MatLabel,
    MatInput,
    FormsModule,
    MatIcon,
    MatSuffix,
    MatMiniFabButton,
    MatError,
    FilePondModule,
    MatHint,
    MatGridList,
    MatGridTile
  ]
})
export class ImgFormComponent implements OnInit {
  public readonly imgs = input<string[]>(undefined);

  public readonly newImages = signal<string[]>([]);

  public readonly onChange = output<string[]>();

  public readonly addImage = signal("");

  readonly myPond = viewChild<any>("myPond");

  pondOptions = {
    class: "my-filepond",
    multiple: true,
    acceptedFileTypes: "image/*",
    imageResizeTargetWidth: 400,
    imageCropAspectRatio: 1,
    imageTransformOutputMimeType: "image/jpeg",
    imageTransformOutputQuality: 50,
    allowFileEncode: true,
    labelIdle:
      'Glisser-déposer vos images ou <span class="filepond--label-action"> Parcourir votre ordinateur </span>',
    labelFileTypeNotAllowed: "Fichiers non authorisé",
    fileValidateTypeLabelExpectedTypes: "Seuls les images sont authorisés"
  };

  pondFiles = [];

  constructor() {
    // Le parent peut changer la liste de l'extérieur (ex. aperçu d'un lien collé) : le formulaire la suit.
    effect(() => {
      const imgs = this.imgs();
      this.newImages.set(imgs ? imgs.slice(0) : []);
    });
  }

  ngOnInit() {
    const imgs = this.imgs();
    this.newImages.set(imgs ? imgs.slice(0) : []);
  }

  public addImg(name: string) {
    if (name.length > 0) {
      this.newImages.update(images => [...(images ?? []), name]);

      this.emitChange();
      this.addImage.set("");
    }
  }

  private emitChange() {
    this.onChange.emit(this.newImages());
  }

  public removeImg(index: number) {
    this.newImages.update(images => images.filter((_, i) => i !== index));
    this.emitChange();
  }

  pondHandleAddFile(event: any) {
    this.addImg(event.file.getFileEncodeDataURL());
    if (!event.error && !event.status) {
      this.myPond().removeFile(event.file.id);
    }
  }
}
