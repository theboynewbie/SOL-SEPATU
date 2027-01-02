# Keep Kotlinx Serialization models
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt
-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class id.sosa.cashier.data.**$$serializer { *; }
-keepclassmembers class id.sosa.cashier.data.** {
    *** Companion;
}
-keepclasseswithmembers class id.sosa.cashier.data.** {
    kotlinx.serialization.KSerializer serializer(...);
}
